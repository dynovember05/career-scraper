import { ChangeEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LayoutList, PanelRight } from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import { AddJobModal } from './components/AddJobModal';
import type { CloudStatus } from './components/CloudSyncPanel';
import { HeaderAndMetrics } from './components/HeaderAndMetrics';
import { JobDetailPanel } from './components/JobDetailPanel';
import { JobListPanel } from './components/JobListPanel';
import { LocalStoreData, RawScrapedJob, ScrapeStatus, UserJobMeta } from './types/job';
import { deadlineState } from './utils/jobFreshness';
import { cloud, mergeStores, readCloudStore, writeCloudStore } from './utils/cloudSync';
import {
  canonicalizeUrl,
  createDefaultUserMeta,
  evaluateCommuteFromSosaeul,
  loadLocalStore,
  mergeJobsWithStore,
  saveLocalStore,
  STORAGE_KEY,
} from './utils/jobHelpers';

const CLOUD_OWNER_KEY = 'devprep_hub_cloud_owner_v1';
const emptyStore = (): LocalStoreData => ({ version: 1, metaByUrl: {}, manualJobs: [], deletedManualUrls: {} });

function loadStoreForUser(userId: string): LocalStoreData {
  try {
    const raw = localStorage.getItem(`${STORAGE_KEY}_${userId}`);
    if (!raw) return emptyStore();
    const parsed = JSON.parse(raw) as Partial<LocalStoreData>;
    return {
      version: 1,
      metaByUrl: parsed.metaByUrl ?? {},
      manualJobs: Array.isArray(parsed.manualJobs) ? parsed.manualJobs : [],
      deletedManualUrls: parsed.deletedManualUrls ?? {},
    };
  } catch {
    return emptyStore();
  }
}

export default function App() {
  const [scrapedJobs, setScrapedJobs] = useState<RawScrapedJob[]>([]);
  const [scrapeStatus, setScrapeStatus] = useState<ScrapeStatus | null>(null);
  const [store, setStore] = useState<LocalStoreData>(() => loadLocalStore());
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [cloudReady, setCloudReady] = useState(false);
  const [cloudStatus, setCloudStatus] = useState<CloudStatus>('local');
  const [cloudError, setCloudError] = useState<string | null>(null);
  const saveQueue = useRef<Promise<void>>(Promise.resolve());

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState('전체');
  const [statusFilter, setStatusFilter] = useState('전체');
  const [onlyGoodCommute, setOnlyGoodCommute] = useState(false);
  const [hideExpired, setHideExpired] = useState(true);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [mobileView, setMobileView] = useState<'list' | 'detail'>('list');

  const showMobileView = (view: 'list' | 'detail') => {
    setMobileView(view);
    if (window.matchMedia('(max-width: 1023px)').matches) window.scrollTo(0, 0);
  };

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

  const fetchLatestJobs = useCallback(
    async (notify = false) => {
      setIsLoading(true);
      try {
        const res = await fetch(`${import.meta.env.BASE_URL}jobs_latest.json`, {
          cache: 'no-store',
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as RawScrapedJob[];
        if (Array.isArray(data)) {
          setScrapedJobs(data);
          setLoadError(false);
          if (notify) {
            showToast(`최신 공고 ${data.length}건을 불러왔습니다.`);
          }
        }
        const statusRes = await fetch(`${import.meta.env.BASE_URL}scrape_status.json`, { cache: 'no-store' });
        if (statusRes.ok) setScrapeStatus((await statusRes.json()) as ScrapeStatus);
      } catch (err) {
        console.error('jobs_latest.json 로드 실패:', err);
        setLoadError(true);
        if (notify) {
          showToast('jobs_latest.json을 불러오지 못했습니다.');
        }
      } finally {
        setIsLoading(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    void fetchLatestJobs(false);
  }, [fetchLatestJobs]);

  useEffect(() => {
    saveLocalStore(store);
    const owner = localStorage.getItem(CLOUD_OWNER_KEY);
    if (owner) localStorage.setItem(`${STORAGE_KEY}_${owner}`, JSON.stringify(store));
  }, [store]);

  useEffect(() => {
    if (!cloud) return;
    const client = cloud;
    let active = true;
    void client.auth.getUser().then(({ data, error }) => {
      if (!active) return;
      if (error && error.name !== 'AuthSessionMissingError') setCloudError(error.message);
      setCloudUser(data.user ?? null);
    });
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
      if (active) setCloudUser(session?.user ?? null);
    });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    if (!cloud || !cloudUser) {
      setCloudReady(false);
      setCloudStatus('local');
      return;
    }
    let active = true;
    setCloudReady(false);
    setCloudStatus('loading');
    setCloudError(null);
    const previousOwner = localStorage.getItem(CLOUD_OWNER_KEY);
    if (previousOwner && previousOwner !== cloudUser.id) {
      setStore(loadStoreForUser(cloudUser.id));
    }
    localStorage.setItem(CLOUD_OWNER_KEY, cloudUser.id);
    void readCloudStore(cloudUser.id).then((remote) => {
      if (!active) return;
      if (remote) setStore((local) => mergeStores(local, remote));
      setCloudReady(true);
      setCloudStatus('saving');
    }).catch((error: unknown) => {
      if (!active) return;
      setCloudStatus('error');
      setCloudError(error instanceof Error ? error.message : '클라우드 데이터를 불러오지 못했어요.');
    });
    return () => { active = false; };
  }, [cloudUser?.id]);

  useEffect(() => {
    if (!cloudReady || !cloudUser) return;
    const userId = cloudUser.id;
    const snapshot = store;
    setCloudStatus('saving');
    const timer = window.setTimeout(() => {
      saveQueue.current = saveQueue.current.catch(() => undefined).then(() => writeCloudStore(userId, snapshot));
      void saveQueue.current.then(() => {
        setCloudStatus('saved');
        setCloudError(null);
      }).catch((error: unknown) => {
        setCloudStatus('error');
        setCloudError(error instanceof Error ? error.message : '클라우드에 저장하지 못했어요.');
      });
    }, 700);
    return () => window.clearTimeout(timer);
  }, [store, cloudReady, cloudUser?.id]);

  const refreshCloud = async () => {
    if (!cloudUser) return;
    setCloudStatus('loading');
    try {
      const remote = await readCloudStore(cloudUser.id);
      if (remote) setStore((local) => mergeStores(local, remote));
      setCloudError(null);
      setCloudStatus('saved');
    } catch (error) {
      setCloudStatus('error');
      setCloudError(error instanceof Error ? error.message : '동기화에 실패했어요.');
    }
  };

  useEffect(() => {
    if (!cloudUser) return;
    const onFocus = () => { void refreshCloud(); };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [cloudUser?.id]);

  const signInCloud = async (email: string) => {
    if (!cloud) return;
    setCloudError(null);
    const { error } = await cloud.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${window.location.origin}${import.meta.env.BASE_URL}` },
    });
    if (error) {
      setCloudError(error.message);
      throw error;
    }
  };

  const signOutCloud = async () => {
    if (!cloud) return;
    const { error } = await cloud.auth.signOut();
    if (error) setCloudError(error.message);
    else {
      setCloudReady(false);
      setCloudUser(null);
      setCloudStatus('local');
      showToast('로그아웃했습니다. 기존 메모는 이 기기에도 남아 있어요.');
    }
  };

  const allJobs = useMemo(
    () => mergeJobsWithStore(scrapedJobs, store),
    [scrapedJobs, store]
  );

  const filteredJobs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allJobs.filter((job) => {
      if (sourceFilter !== '전체' && job.source !== sourceFilter) return false;
      if (statusFilter !== '전체' && job.meta.status !== statusFilter)
        return false;
      if (onlyGoodCommute) {
        const tier = evaluateCommuteFromSosaeul(job.location).tier;
        if (tier !== 'optimal' && tier !== 'acceptable') return false;
      }
      if (hideExpired && deadlineState(job) === 'expired') return false;
      if (!q) return true;
      return (
        job.company.toLowerCase().includes(q) ||
        job.title.toLowerCase().includes(q) ||
        job.location.toLowerCase().includes(q) ||
        job.keyword.toLowerCase().includes(q)
      );
    });
  }, [allJobs, searchQuery, sourceFilter, statusFilter, onlyGoodCommute, hideExpired]);

  useEffect(() => {
    if (filteredJobs.length > 0 && !filteredJobs.some((item) => item.canonicalUrl === selectedId)) {
      setSelectedId(filteredJobs[0].canonicalUrl);
    } else if (filteredJobs.length === 0 && selectedId !== null) {
      setSelectedId(null);
    }
  }, [filteredJobs, selectedId]);

  const selectedJob = useMemo(
    () => allJobs.find((j) => j.canonicalUrl === selectedId) ?? null,
    [allJobs, selectedId]
  );

  const lastScrapedAt = useMemo(() => {
    if (scrapedJobs.length === 0) return null;
    return scrapedJobs[0].scrapedAt || null;
  }, [scrapedJobs]);

  const handleUpdateMeta = useCallback(
    (canonicalUrl: string, updater: (prev: UserJobMeta) => UserJobMeta) => {
      setStore((prevStore) => {
        const targetJob = allJobs.find((j) => j.canonicalUrl === canonicalUrl);
        const currentMeta =
          prevStore.metaByUrl[canonicalUrl] ??
          (targetJob ? targetJob.meta : createDefaultUserMeta(scrapedJobs[0]));
        const nextMeta: UserJobMeta = {
          ...updater(currentMeta),
          updatedAt: new Date().toISOString(),
        };
        return {
          ...prevStore,
          metaByUrl: {
            ...prevStore.metaByUrl,
            [canonicalUrl]: nextMeta,
          },
        };
      });
    },
    [allJobs, scrapedJobs]
  );

  const handleAddManualJob = (job: RawScrapedJob) => {
    const canon = canonicalizeUrl(job.url) || job.id;
    setStore((prev) => {
      const deletedManualUrls = { ...prev.deletedManualUrls };
      delete deletedManualUrls[canon];
      return { ...prev, manualJobs: [job, ...prev.manualJobs], deletedManualUrls };
    });
    setSelectedId(canon);
    showMobileView('detail');
    showToast(`'${job.company}' 공고를 추가했습니다.`);
  };

  const handleDeleteManualJob = (canonicalUrl: string) => {
    setStore((prev) => {
      const nextMeta = { ...prev.metaByUrl };
      delete nextMeta[canonicalUrl];
      return {
        ...prev,
        metaByUrl: nextMeta,
        deletedManualUrls: { ...prev.deletedManualUrls, [canonicalUrl]: new Date().toISOString() },
        manualJobs: prev.manualJobs.filter(
          (j) => (canonicalizeUrl(j.url) || j.id) !== canonicalUrl
        ),
      };
    });
    showToast('직접 추가한 공고를 삭제했습니다.');
  };

  const handleExport = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      app: 'DevPrep Hub',
      scrapedJobs,
      store,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `devprep-hub-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('전체 공고 및 메모 백업 JSON을 내보냈습니다.');
  };

  const handleImportFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (Array.isArray(parsed)) {
          setScrapedJobs(parsed as RawScrapedJob[]);
          showToast(`수집 공고 ${parsed.length}건을 불러왔습니다.`);
        } else if (parsed && typeof parsed === 'object' && parsed.store) {
          if (Array.isArray(parsed.scrapedJobs)) {
            setScrapedJobs(parsed.scrapedJobs as RawScrapedJob[]);
          }
          setStore({
            version: 1,
            metaByUrl: parsed.store.metaByUrl ?? {},
            manualJobs: Array.isArray(parsed.store.manualJobs)
              ? parsed.store.manualJobs
              : [],
            deletedManualUrls: parsed.store.deletedManualUrls ?? {},
          });
          showToast('백업 파일(공고 + 메모)을 복원했습니다.');
        } else {
          showToast('지원하지 않는 JSON 형식입니다.');
        }
      } catch {
        showToast('JSON 파일을 읽는 중 오류가 발생했습니다.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="hallmark-app min-h-screen text-slate-900">
      <HeaderAndMetrics
        jobs={allJobs}
        lastScrapedAt={lastScrapedAt}
        scrapeStatus={scrapeStatus}
        isLoading={isLoading}
        onRefresh={() => void fetchLatestJobs(true)}
        onImportClick={() => fileInputRef.current?.click()}
        onExportClick={handleExport}
        onAddJobClick={() => setAddModalOpen(true)}
        cloudConfigured={Boolean(cloud)}
        cloudEmail={cloudUser?.email ?? null}
        cloudStatus={cloudStatus}
        cloudError={cloudError}
        onCloudSignIn={signInCloud}
        onCloudSignOut={signOutCloud}
        onCloudRefresh={refreshCloud}
      />

      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        onChange={handleImportFile}
        className="hidden"
      />

      <main className="mx-auto max-w-[1480px] px-4 py-6 pb-28 sm:px-6 lg:pb-8">
        {isLoading && allJobs.length === 0 && <div className="app-notice" role="status">공고를 불러오는 중이에요…</div>}
        {loadError && <div className="app-notice app-notice-error" role="alert">최신 공고를 불러오지 못했어요. <button type="button" onClick={() => void fetchLatestJobs(true)}>다시 시도</button></div>}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className={`${mobileView === 'detail' ? 'hidden lg:block' : ''} lg:col-span-5 xl:col-span-4`}>
            <JobListPanel
              jobs={filteredJobs}
              selectedId={selectedId}
              onSelect={(id) => { setSelectedId(id); showMobileView('detail'); }}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              sourceFilter={sourceFilter}
              onSourceFilterChange={setSourceFilter}
              statusFilter={statusFilter}
              onStatusFilterChange={setStatusFilter}
              onlyGoodCommute={onlyGoodCommute}
              onOnlyGoodCommuteChange={setOnlyGoodCommute}
              hideExpired={hideExpired}
              onHideExpiredChange={setHideExpired}
              sources={['전체', ...Array.from(new Set(allJobs.map((job) => job.source)))]}
            />
          </div>

          <div className={`${mobileView === 'list' ? 'hidden lg:block' : ''} lg:col-span-7 xl:col-span-8`}>
            <JobDetailPanel
              job={selectedJob}
              onUpdateMeta={handleUpdateMeta}
              onDeleteManualJob={handleDeleteManualJob}
            />
          </div>
        </div>
      </main>

      <nav className="hallmark-mobile-nav lg:hidden" aria-label="모바일 화면 전환">
        <button type="button" onClick={() => showMobileView('list')} className={mobileView === 'list' ? 'is-active' : ''}>
          <LayoutList className="h-4 w-4" /> 공고 목록
        </button>
        <button type="button" onClick={() => showMobileView('detail')} className={mobileView === 'detail' ? 'is-active' : ''}>
          <PanelRight className="h-4 w-4" /> 공고 상세
        </button>
      </nav>

      <AddJobModal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        onAdd={handleAddManualJob}
      />

      {toast && (
        <div className="fixed right-5 bottom-5 z-50 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
