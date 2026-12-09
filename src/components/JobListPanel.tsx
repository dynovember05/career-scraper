import { useState } from 'react';
import { ChevronDown, MapPin, Search, SlidersHorizontal } from 'lucide-react';
import { JOB_STATUSES, JobItem } from '../types/job';
import { evaluateCommuteFromSosaeul } from '../utils/jobHelpers';
import { deadlineState } from '../utils/jobFreshness';
import { getCompanyInsight } from '../data/companyInsights';
import { assessResumeMatch } from '../utils/resumeMatch';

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

export function JobListPanel({ jobs, selectedId, onSelect, searchQuery, onSearchChange, sourceFilter, onSourceFilterChange, statusFilter, onStatusFilterChange, onlyGoodCommute, onOnlyGoodCommuteChange, hideExpired, onHideExpiredChange, sources }: JobListPanelProps) {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const customFilterCount = Number(sourceFilter !== '전체') + Number(statusFilter !== '전체') + Number(onlyGoodCommute) + Number(!hideExpired);

  return <aside className="jobs-panel" aria-label="채용 공고 목록">
    <div className="jobs-panel-head">
      <div className="panel-title-row"><div><p className="section-kicker">EXPLORE</p><h2>채용 공고</h2></div><span className="count-badge">{jobs.length}건</span></div>
      <div className="search-row">
        <Search size={18} aria-hidden="true" />
        <input type="search" value={searchQuery} onChange={(event) => onSearchChange(event.target.value)} placeholder="회사·직무·지역 검색" aria-label="공고 검색" />
      </div>
      <button type="button" className="filter-toggle" onClick={() => setFiltersOpen((open) => !open)} aria-expanded={filtersOpen} aria-controls="job-filters"><SlidersHorizontal size={16} /> 필터 {customFilterCount > 0 && <span className="filter-count">{customFilterCount}</span>}<ChevronDown size={16} className={filtersOpen ? 'rotate-180' : ''} /></button>
      {filtersOpen && <div className="filter-options" id="job-filters">
        <div className="filter-field"><label htmlFor="source-filter">채용 사이트</label><select id="source-filter" value={sourceFilter} onChange={(event) => onSourceFilterChange(event.target.value)}>{sources.map((source) => <option key={source} value={source}>{source}</option>)}</select></div>
        <div className="filter-field"><label htmlFor="status-filter">지원 상태</label><select id="status-filter" value={statusFilter} onChange={(event) => onStatusFilterChange(event.target.value)}><option value="전체">전체</option>{JOB_STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}</select></div>
        <label className="filter-check"><input type="checkbox" checked={onlyGoodCommute} onChange={(event) => onOnlyGoodCommuteChange(event.target.checked)} /> 통근 가능한 공고만</label>
        <label className="filter-check"><input type="checkbox" checked={hideExpired} onChange={(event) => onHideExpiredChange(event.target.checked)} /> 마감 공고 숨기기</label>
      </div>}
    </div>
    <div className="jobs-list">
      {jobs.length === 0 ? <div className="list-empty"><p>조건에 맞는 공고가 없어요.</p><button type="button" onClick={() => { onSearchChange(''); onSourceFilterChange('전체'); onStatusFilterChange('전체'); onOnlyGoodCommuteChange(false); onHideExpiredChange(false); }}>필터 초기화</button></div> : jobs.map((job) => {
        const commute = evaluateCommuteFromSosaeul(job.location);
        const insight = getCompanyInsight(job.company);
        const match = assessResumeMatch(job);
        const expired = deadlineState(job) === 'expired';
        return <button key={job.canonicalUrl} type="button" onClick={() => onSelect(job.canonicalUrl)} aria-current={job.canonicalUrl === selectedId ? 'true' : undefined} className={`job-row ${job.canonicalUrl === selectedId ? 'is-selected' : ''}`}>
          <span className="job-row-top"><span className="job-company">{job.company}</span><span className="job-status"><i aria-hidden="true" />{job.meta.status}</span></span>
          <span className="job-title">{job.title}</span>
          <span className="job-match-row" title="공고 제목·경력 표기 기준 1차 연관도. 원문 자격요건 확인 필요">
            <span className={`job-match-badge is-${match.level}`}>{match.label}</span>
            <span className="job-match-reason">{match.reason}</span>
          </span>
          <span className="job-row-meta"><span><MapPin size={13} aria-hidden="true" />{job.location}</span><span>{commute.label}</span><span>{expired ? '마감' : job.deadline}</span>{insight && <span>★ {insight.rating.toFixed(1)}</span>}</span>
        </button>;
      })}
    </div>
  </aside>;
}
