import { useState } from 'react';
import { BriefcaseBusiness, ChevronDown, Cloud, Download, ExternalLink, FolderGit2, Plus, RefreshCw, Upload } from 'lucide-react';
import { USER_PROFILE } from '../data/profile';
import { JobItem, ScrapeStatus } from '../types/job';
import { evaluateCommuteFromSosaeul } from '../utils/jobHelpers';
import { assessResumeMatch } from '../utils/resumeMatch';
import { CloudSyncPanel, type CloudStatus } from './CloudSyncPanel';

interface HeaderAndMetricsProps {
  jobs: JobItem[];
  lastScrapedAt: string | null;
  scrapeStatus: ScrapeStatus | null;
  isLoading: boolean;
  onRefresh: () => void;
  onImportClick: () => void;
  onExportClick: () => void;
  onAddJobClick: () => void;
  cloudConfigured: boolean;
  cloudEmail: string | null;
  cloudStatus: CloudStatus;
  cloudError: string | null;
  onCloudSignIn: (email: string) => Promise<void>;
  onCloudSignOut: () => Promise<void>;
  onCloudRefresh: () => Promise<void>;
}

export function HeaderAndMetrics({ jobs, lastScrapedAt, scrapeStatus, isLoading, onRefresh, onImportClick, onExportClick, onAddJobClick, cloudConfigured, cloudEmail, cloudStatus, cloudError, onCloudSignIn, onCloudSignOut, onCloudRefresh }: HeaderAndMetricsProps) {
  const [moreOpen, setMoreOpen] = useState(false);
  const commuteCount = jobs.filter((job) => ['optimal', 'acceptable'].includes(evaluateCommuteFromSosaeul(job.location).tier)).length;
  const highMatchCount = jobs.filter((job) => assessResumeMatch(job).level === 'high').length;
  const activeCount = jobs.filter((job) => ['준비중', '지원완료', '서류합격', '면접', '최종합격'].includes(job.meta.status)).length;

  return (
    <header className="app-header">
      <div className="app-header-inner">
        <div className="brand-block">
          <div className="brand-mark" aria-hidden="true"><BriefcaseBusiness size={21} strokeWidth={1.8} /></div>
          <div>
            <h1>DevPrep Hub</h1>
            <p>내게 맞는 공고를 고르고, 지원을 준비해요</p>
          </div>
        </div>
        <div className="header-actions">
          <button type="button" className="button button-primary" onClick={onAddJobClick}><Plus size={17} /> 공고 추가</button>
          <button type="button" className="button button-quiet" onClick={() => setMoreOpen((open) => !open)} aria-expanded={moreOpen} aria-controls="hub-tools"><span>도구·설정</span><ChevronDown size={16} className={moreOpen ? 'rotate-180' : ''} /></button>
        </div>
      </div>
      <div className="header-summary" aria-label="취업 준비 현황">
        <span><strong>{jobs.length}</strong>개 공고</span>
        <span><strong>{highMatchCount}</strong>개 프로젝트 연관</span>
        <span><strong>{commuteCount}</strong>개 통근 가능</span>
        <span><strong>{activeCount}</strong>개 지원 진행</span>
        {cloudEmail && <span className="cloud-sync-indicator"><Cloud size={14} />{cloudStatus === 'saved' ? '동기화됨' : cloudStatus === 'saving' ? '동기화 중' : cloudStatus === 'error' ? '동기화 오류' : '불러오는 중'}</span>}
        {lastScrapedAt && <span className="summary-freshness">최근 수집 {lastScrapedAt} KST</span>}
      </div>
      {moreOpen && (
        <div className="header-drawer" id="hub-tools">
          <div className="header-tool-row">
            <button type="button" className="button button-secondary" onClick={onRefresh} disabled={isLoading}><RefreshCw size={16} className={isLoading ? 'animate-spin' : ''} /> 새로고침</button>
            <button type="button" className="button button-secondary" onClick={onImportClick}><Upload size={16} /> 백업 가져오기</button>
            <button type="button" className="button button-secondary" onClick={onExportClick}><Download size={16} /> 백업 내보내기</button>
          </div>
          <div className="drawer-section">
            <h2>나의 지원 기준</h2>
            <p>{USER_PROFILE.targetRole} · {USER_PROFILE.departureStation} 출발 · {USER_PROFILE.commutePreference}</p>
            <p className="drawer-muted">{USER_PROFILE.targetTracks.join(' · ')}</p>
            <p className="drawer-muted">이력서: {USER_PROFILE.resumeHighlights.join(' · ')}</p>
          </div>
          <div className="drawer-section">
            <h2>프로젝트</h2>
            <div className="project-links">
              {USER_PROFILE.projects.map((project) => <a key={project.id} href={project.githubUrl} target="_blank" rel="noreferrer"><FolderGit2 size={15} />{project.name}<ExternalLink size={13} /></a>)}
            </div>
          </div>
          <CloudSyncPanel configured={cloudConfigured} email={cloudEmail} status={cloudStatus} error={cloudError} onSignIn={onCloudSignIn} onSignOut={onCloudSignOut} onRefresh={onCloudRefresh} />
          {scrapeStatus && <div className="drawer-section">
            <h2>수집 상태 <span className="drawer-muted">{scrapeStatus.checkedAt} KST</span></h2>
            <div className="source-status-list">{Object.entries(scrapeStatus.sources).map(([name, source]) => <span key={name}>{name} {source.accepted}건{source.errors.length > 0 ? ` · 오류 ${source.errors.length}` : ''}</span>)}</div>
            {scrapeStatus.dataPreserved && <p className="drawer-muted">신규 수집이 없어 이전 공고를 유지했어요.</p>}
          </div>}
        </div>
      )}
    </header>
  );
}
