import { Calendar, MapPin, Search, SlidersHorizontal } from 'lucide-react';
import { JOB_STATUSES, JobItem, JobStatus } from '../types/job';
import { evaluateCommuteFromSosaeul } from '../utils/jobHelpers';
import { deadlineState } from '../utils/jobFreshness';
import { getCompanyInsight } from '../data/companyInsights';

interface JobListPanelProps {
  jobs: JobItem[];
  selectedId: string | null;
  onSelect: (canonicalUrl: string) => void;
  searchQuery: string;
  onSearchChange: (val: string) => void;
  sourceFilter: string;
  onSourceFilterChange: (val: string) => void;
  statusFilter: string;
  onStatusFilterChange: (val: string) => void;
  onlyGoodCommute: boolean;
  onOnlyGoodCommuteChange: (val: boolean) => void;
  hideExpired: boolean;
  onHideExpiredChange: (val: boolean) => void;
  sources: string[];
}

const STATUS_BADGE_STYLES: Record<JobStatus, string> = {
  관심: 'bg-slate-100 text-slate-700',
  준비중: 'bg-amber-100 text-amber-800',
  지원완료: 'bg-blue-100 text-blue-800',
  서류합격: 'bg-violet-100 text-violet-800',
  면접: 'bg-indigo-100 text-indigo-800',
  최종합격: 'bg-emerald-100 text-emerald-800',
  보류: 'bg-rose-50 text-rose-600',
};

const COMMUTE_BADGE_STYLES = {
  optimal: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  acceptable: 'bg-sky-50 text-sky-700 border-sky-200',
  far: 'bg-rose-50 text-rose-700 border-rose-200',
  unknown: 'bg-slate-50 text-slate-600 border-slate-200',
};

export function JobListPanel({
  jobs,
  selectedId,
  onSelect,
  searchQuery,
  onSearchChange,
  sourceFilter,
  onSourceFilterChange,
  statusFilter,
  onStatusFilterChange,
  onlyGoodCommute,
  onOnlyGoodCommuteChange,
  hideExpired,
  onHideExpiredChange,
  sources,
}: JobListPanelProps) {

  return (
    <aside className="hallmark-list flex flex-col rounded-2xl border border-slate-200 bg-white shadow-xs lg:h-[calc(100vh-310px)] lg:min-h-[580px]">
      {/* Search & Filters */}
      <div className="hallmark-list-top space-y-3 border-b border-slate-200 p-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="hallmark-eyebrow">OPPORTUNITIES</p>
            <h2 className="hallmark-section-title mt-1 text-xl font-semibold">살펴볼 공고</h2>
          </div>
          <span className="hallmark-count">{jobs.length}건</span>
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="회사명, 공고명, 키워드, 지역 검색..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
          />
        </div>

        {/* Source filter */}
        <div className="flex flex-wrap items-center gap-1.5">
          {sources.map((src) => {
            const active = sourceFilter === src;
            return (
              <button
                key={src}
                type="button"
                onClick={() => onSourceFilterChange(src)}
                className={`hallmark-filter-chip rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  active
                    ? 'is-active bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {src}
              </button>
            );
          })}
        </div>

        {/* Status filter + Commute toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <SlidersHorizontal className="h-3.5 w-3.5 text-slate-400" />
            <select
              value={statusFilter}
              onChange={(e) => onStatusFilterChange(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
            >
              <option value="전체">상태: 전체</option>
              {JOB_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={onlyGoodCommute}
              onChange={(e) => onOnlyGoodCommuteChange(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            소새울역 통근권만
          </label>
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-700">
            <input type="checkbox" checked={hideExpired} onChange={(e) => onHideExpiredChange(e.target.checked)} />
            마감 공고 숨기기
          </label>
        </div>

        <div className="text-[11px] font-medium text-slate-500">
          필터 결과 <span className="font-bold text-slate-800">{jobs.length}</span>건
        </div>
      </div>

      {/* Job cards */}
      <div className="hallmark-list-body flex-1 divide-y divide-slate-100 overflow-y-auto">
        {jobs.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <p className="text-sm font-medium text-slate-600">
              조건에 맞는 공고가 없습니다.
            </p>
            <p className="mt-1 text-xs text-slate-400">
              필터를 초기화하거나 상단에서 새 공고를 추가해 보세요.
            </p>
          </div>
        ) : (
          jobs.map((job) => {
            const isSelected = job.canonicalUrl === selectedId;
            const commute = evaluateCommuteFromSosaeul(job.location);
            const doneCount = job.meta.checklist.filter((c) => c.done).length;
            const totalCount = job.meta.checklist.length;
            const deadline = deadlineState(job);
            const insight = getCompanyInsight(job.company);

            return (
              <button
                key={job.canonicalUrl}
                type="button"
                onClick={() => onSelect(job.canonicalUrl)}
                className={`hallmark-job-card block w-full p-4 text-left transition ${
                  isSelected
                    ? 'is-selected bg-indigo-50/70 ring-1 ring-inset ring-indigo-200'
                    : 'hover:bg-slate-50'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-semibold text-indigo-700">
                      {job.company}
                    </span>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                      {job.source}
                    </span>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                      {job.employmentType}
                    </span>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      STATUS_BADGE_STYLES[job.meta.status]
                    }`}
                  >
                    {job.meta.status}
                  </span>
                </div>

                <h3 className="mt-1.5 line-clamp-2 text-sm font-semibold text-slate-900">
                  {job.title}
                </h3>

                <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3 text-slate-400" />
                    {job.location}
                  </span>
                  <span
                    className={`rounded border px-1.5 py-0.2 text-[10px] font-medium ${
                      COMMUTE_BADGE_STYLES[commute.tier]
                    }`}
                  >
                    {commute.label}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3 w-3 text-slate-400" />
                    {deadline === 'expired' ? `마감 · ${job.deadline}` : job.deadline}
                  </span>
                  {job.quality === 'review' && <span className="rounded bg-amber-50 px-1.5 py-0.5 text-amber-700">자격 확인 필요</span>}
                  {insight && <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-indigo-700">잡플래닛 {insight.rating.toFixed(1)} · 리뷰 {insight.reviewCount}</span>}
                </div>

                <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-400">
                  <span className="rounded bg-slate-100/80 px-1.5 py-0.5 text-[10px] text-slate-500">
                    #{job.keyword}
                  </span>
                  <span>
                    체크리스트 {doneCount}/{totalCount}
                  </span>
                </div>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}
