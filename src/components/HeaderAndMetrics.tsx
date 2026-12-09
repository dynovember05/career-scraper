import { useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  FolderGit2,
  MapPin,
  Plus,
  RefreshCw,
  Sparkles,
  Upload,
} from 'lucide-react';
import { USER_PROFILE } from '../data/profile';
import { JobItem, ScrapeStatus } from '../types/job';
import { evaluateCommuteFromSosaeul } from '../utils/jobHelpers';

interface HeaderAndMetricsProps {
  jobs: JobItem[];
  lastScrapedAt: string | null;
  scrapeStatus: ScrapeStatus | null;
  isLoading: boolean;
  onRefresh: () => void;
  onImportClick: () => void;
  onExportClick: () => void;
  onAddJobClick: () => void;
}

export function HeaderAndMetrics({
  jobs,
  lastScrapedAt,
  scrapeStatus,
  isLoading,
  onRefresh,
  onImportClick,
  onExportClick,
  onAddJobClick,
}: HeaderAndMetricsProps) {
  const [profileOpen, setProfileOpen] = useState(false);

  const totalJobs = jobs.length;
  const goodCommuteCount = jobs.filter((j) => {
    const tier = evaluateCommuteFromSosaeul(j.location).tier;
    return tier === 'optimal' || tier === 'acceptable';
  }).length;

  const statusCounts = {
    interested: jobs.filter((j) => j.meta.status === '관심').length,
    preparing: jobs.filter((j) => j.meta.status === '준비중').length,
    applied: jobs.filter((j) =>
      ['지원완료', '서류합격', '면접', '최종합격'].includes(j.meta.status)
    ).length,
  };

  const totalChecklist = jobs.reduce((acc, j) => acc + j.meta.checklist.length, 0);
  const doneChecklist = jobs.reduce(
    (acc, j) => acc + j.meta.checklist.filter((c) => c.done).length,
    0
  );
  const checklistRate =
    totalChecklist > 0 ? Math.round((doneChecklist / totalChecklist) * 100) : 0;

  return (
    <header className="hallmark-header border-b border-slate-200 bg-white">
      <div className="mx-auto max-w-[1480px] px-4 py-5 sm:px-6 sm:py-7">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div className="hallmark-seal flex h-12 w-12 items-center justify-center rounded-xl text-white shadow-sm">
              <Briefcase className="h-5 w-5" />
            </div>
            <div>
              <div className="hallmark-eyebrow mb-1">YOUR NEXT CHAPTER · CAREER DESK</div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="hallmark-wordmark text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                  DevPrep Hub
                </h1>
                <span className="hallmark-mini-pill rounded-full px-2.5 py-0.5 text-xs font-medium">
                  나의 취업 준비 공간
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                {lastScrapedAt
                  ? `공고를 모으고, 살펴보고, 준비해요 · 최근 수집 ${lastScrapedAt} KST`
                  : '공고를 모으고, 살펴보고, 준비해요'}
              </p>
            </div>
          </div>

          <div className="hallmark-actions flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onAddJobClick}
              className="hallmark-primary-button inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition"
            >
              <Plus className="h-3.5 w-3.5" />
              공고 직접 추가
            </button>
            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              className="hallmark-secondary-button inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`}
              />
              최신 JSON 불러오기
            </button>
            <button
              type="button"
              onClick={onImportClick}
              className="hallmark-secondary-button inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition"
            >
              <Upload className="h-3.5 w-3.5" />
              JSON 가져오기
            </button>
            <button
              type="button"
              onClick={onExportClick}
              className="hallmark-secondary-button inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition"
            >
              <Download className="h-3.5 w-3.5" />
              백업 내보내기
            </button>
          </div>
        </div>

        {scrapeStatus && (
          <div className="hallmark-source-row mt-5 flex flex-wrap items-center gap-2 text-[11px] text-slate-600">
            <span>수집 확인: {scrapeStatus.checkedAt} KST</span>
            {Object.entries(scrapeStatus.sources).map(([name, source]) => (
              <span key={name} className={`rounded-full px-2 py-0.5 ${source.errors.length ? 'bg-amber-50 text-amber-800' : 'bg-emerald-50 text-emerald-800'}`}>
                {name} {source.accepted}건{source.errors.length ? ` · 오류 ${source.errors.length}` : ''}
              </span>
            ))}
            {scrapeStatus.dataPreserved && <span className="text-amber-700">이번 수집 0건 · 이전 데이터 유지</span>}
          </div>
        )}

        {/* Profile summary strip */}
        <div className="hallmark-profile mt-5 rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-700">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
                <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
                {USER_PROFILE.targetRole}
              </span>
              <span className="text-slate-300">|</span>
              <span>{USER_PROFILE.targetTracks.join(' · ')}</span>
              <span className="text-slate-300">|</span>
              <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                <MapPin className="h-3.5 w-3.5" />
                {USER_PROFILE.departureStation} → {USER_PROFILE.commutePreference}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setProfileOpen((prev) => !prev)}
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800"
            >
              내 프로젝트 · 기준 스펙 {profileOpen ? '접기' : '펼치기'}
              {profileOpen ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          </div>

          {profileOpen && (
            <div className="mt-3 grid gap-3 border-t border-slate-200 pt-3 md:grid-cols-2">
              {USER_PROFILE.projects.map((proj) => (
                <div
                  key={proj.id}
                  className="rounded-lg border border-slate-200 bg-white p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                        <FolderGit2 className="h-3.5 w-3.5 text-indigo-600" />
                        {proj.name}
                      </div>
                      <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                        {proj.role}
                      </p>
                    </div>
                    <a
                      href={proj.githubUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-50 hover:text-indigo-600"
                    >
                      GitHub
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-600">{proj.summary}</p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {proj.stack.map((tech) => (
                      <span
                        key={tech}
                        className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-700"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
              <div className="md:col-span-2 rounded-lg bg-amber-50/80 px-3 py-2 text-xs text-amber-900 border border-amber-200/80">
                <span className="font-semibold">현재 역량 보완 포인트:</span>{' '}
                {USER_PROFILE.growthFocus}
              </div>
            </div>
          )}
        </div>

        {/* KPI Cards */}
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="hallmark-metric rounded-xl border border-slate-200 bg-white px-4 py-3">
            <div className="text-xs font-medium text-slate-500">
              총 관리 공고
            </div>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-2xl font-bold text-slate-900">
                {totalJobs}
                <span className="ml-1 text-sm font-normal text-slate-500">건</span>
              </span>
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
                통근 권장 {goodCommuteCount}건
              </span>
            </div>
          </div>

          <div className="hallmark-metric rounded-xl border border-slate-200 bg-white px-4 py-3">
            <div className="text-xs font-medium text-slate-500">지원 현황</div>
            <div className="mt-1.5 flex items-center gap-3 text-xs">
              <div className="flex items-baseline gap-1">
                <span className="text-slate-500">관심</span>
                <span className="text-lg font-bold text-slate-800">
                  {statusCounts.interested}
                </span>
              </div>
              <span className="text-slate-200">|</span>
              <div className="flex items-baseline gap-1">
                <span className="text-amber-600">준비중</span>
                <span className="text-lg font-bold text-amber-600">
                  {statusCounts.preparing}
                </span>
              </div>
              <span className="text-slate-200">|</span>
              <div className="flex items-baseline gap-1">
                <span className="text-indigo-600">지원/진행</span>
                <span className="text-lg font-bold text-indigo-600">
                  {statusCounts.applied}
                </span>
              </div>
            </div>
          </div>

          <div className="hallmark-metric rounded-xl border border-slate-200 bg-white px-4 py-3">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5 text-indigo-600" />
                전체 체크리스트 달성률
              </span>
              <span className="font-semibold text-slate-700">
                {doneChecklist} / {totalChecklist}
              </span>
            </div>
            <div className="mt-1.5 flex items-center gap-3">
              <span className="text-2xl font-bold text-slate-900">
                {checklistRate}%
              </span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-indigo-600 transition-all duration-300"
                  style={{ width: `${checklistRate}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
