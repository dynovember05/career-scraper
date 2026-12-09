import { useState } from 'react';
import {
  Building2,
  CheckSquare,
  ExternalLink,
  FileText,
  FolderGit2,
  MapPin,
  MessageSquareText,
  Plus,
  Sparkles,
  Square,
  Star,
  Trash2,
} from 'lucide-react';
import { USER_PROFILE } from '../data/profile';
import { getCompanyInsight } from '../data/companyInsights';
import {
  ChecklistItem,
  InterviewQA,
  JOB_STATUSES,
  JobItem,
  JobStatus,
  UserJobMeta,
} from '../types/job';
import { evaluateCommuteFromSosaeul } from '../utils/jobHelpers';
import { deadlineState } from '../utils/jobFreshness';
import { assessResumeMatch } from '../utils/resumeMatch';

interface JobDetailPanelProps {
  job: JobItem | null;
  onUpdateMeta: (canonicalUrl: string, updater: (prev: UserJobMeta) => UserJobMeta) => void;
  onDeleteManualJob: (canonicalUrl: string) => void;
}

type DetailTab = 'overview' | 'matching' | 'prep';

export function JobDetailPanel({
  job,
  onUpdateMeta,
  onDeleteManualJob,
}: JobDetailPanelProps) {
  const [activeTab, setActiveTab] = useState<DetailTab>('overview');
  const [newStrength, setNewStrength] = useState('');
  const [newGap, setNewGap] = useState('');
  const [newCheckText, setNewCheckText] = useState('');
  const [newQuestion, setNewQuestion] = useState('');
  const [newQaCategory, setNewQaCategory] =
    useState<InterviewQA['category']>('프로젝트');

  if (!job) {
    return (
      <section className="hallmark-detail flex min-h-[540px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
        <Building2 className="h-10 w-10 text-slate-300" />
        <p className="mt-3 text-sm font-semibold text-slate-700">
          좌측 목록에서 공고를 선택해 주세요
        </p>
        <p className="mt-1 text-xs text-slate-500">
          개요·통근·평점, 스펙 매칭 분석, 체크리스트 및 면접 노트를 한곳에서 관리할 수 있습니다.
        </p>
      </section>
    );
  }

  const commute = evaluateCommuteFromSosaeul(job.location);
  const resumeMatch = assessResumeMatch(job);
  const transitMapUrl = job.address
    ? `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent('소새울역')}&destination=${encodeURIComponent(job.address)}&travelmode=transit`
    : null;
  const mapsEmbedKey = import.meta.env.VITE_GOOGLE_MAPS_EMBED_KEY?.trim();
  const transitEmbedUrl = job.address && mapsEmbedKey
    ? `https://www.google.com/maps/embed/v1/directions?key=${encodeURIComponent(mapsEmbedKey)}&origin=${encodeURIComponent('소새울역')}&destination=${encodeURIComponent(job.address)}&mode=transit&language=ko&region=kr`
    : null;
  const insight = getCompanyInsight(job.company);
  const deadline = deadlineState(job);
  const { meta } = job;
  const doneCount = meta.checklist.filter((c) => c.done).length;
  const checkPct =
    meta.checklist.length > 0
      ? Math.round((doneCount / meta.checklist.length) * 100)
      : 0;

  const update = (updater: (prev: UserJobMeta) => UserJobMeta) => {
    onUpdateMeta(job.canonicalUrl, updater);
  };

  const handleAddStrength = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    update((prev) => ({
      ...prev,
      matching: {
        ...prev.matching,
        strengths: [...prev.matching.strengths, trimmed],
      },
    }));
    setNewStrength('');
  };

  const handleAddGap = () => {
    const trimmed = newGap.trim();
    if (!trimmed) return;
    update((prev) => ({
      ...prev,
      matching: {
        ...prev.matching,
        gaps: [...prev.matching.gaps, trimmed],
      },
    }));
    setNewGap('');
  };

  const handleAddChecklist = () => {
    const trimmed = newCheckText.trim();
    if (!trimmed) return;
    const item: ChecklistItem = {
      id: `chk-${Date.now()}`,
      text: trimmed,
      done: false,
    };
    update((prev) => ({
      ...prev,
      checklist: [...prev.checklist, item],
    }));
    setNewCheckText('');
  };

  const handleAddQA = () => {
    const trimmed = newQuestion.trim();
    if (!trimmed) return;
    const qa: InterviewQA = {
      id: `qa-${Date.now()}`,
      category: newQaCategory,
      question: trimmed,
      answer: '',
    };
    update((prev) => ({
      ...prev,
      interviewNotes: [...prev.interviewNotes, qa],
    }));
    setNewQuestion('');
  };

  return (
    <section className="detail-panel flex flex-col">
      {/* Detail Header */}
      <div className="detail-head">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-bold text-blue-700">{job.company}</span>
              <span className="rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-600">
                {job.source}
              </span>
              <span className="rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-600">
                {job.employmentType}
              </span>
            </div>
            <h2 className="detail-title">
              {job.title}
            </h2>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <select
              aria-label="지원 상태"
              value={meta.status}
              onChange={(e) =>
                update((prev) => ({
                  ...prev,
                  status: e.target.value as JobStatus,
                }))
              }
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 focus:border-blue-500 focus:outline-none"
            >
              {JOB_STATUSES.map((st) => (
                <option key={st} value={st}>
                  상태: {st}
                </option>
              ))}
            </select>

            {job.url && (
              <a
                href={job.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800"
              >
                원문 공고 열기
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}

            {job.isManual && (
              <button
                type="button"
                onClick={() => onDeleteManualJob(job.canonicalUrl)}
                title="직접 추가한 공고 삭제"
                className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* 3-Tab Navigation */}
        <div className="detail-tabs" role="tablist" aria-label="공고 상세 정보" onKeyDown={(event) => {
          const tabs: DetailTab[] = ['overview', 'matching', 'prep'];
          const current = tabs.indexOf(activeTab);
          const next = event.key === 'ArrowRight' ? (current + 1) % tabs.length : event.key === 'ArrowLeft' ? (current + tabs.length - 1) % tabs.length : event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : -1;
          if (next < 0) return;
          event.preventDefault();
          setActiveTab(tabs[next]);
          (event.currentTarget.querySelectorAll('[role="tab"]')[next] as HTMLButtonElement).focus();
        }}>
          <button
            type="button"
            id="tab-overview"
            onClick={() => setActiveTab('overview')}
            role="tab" aria-selected={activeTab === 'overview'} aria-controls="job-tab-panel" tabIndex={activeTab === 'overview' ? 0 : -1}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold ${
              activeTab === 'overview'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            공고 요약
          </button>
          <button
            type="button"
            id="tab-matching"
            onClick={() => setActiveTab('matching')}
            role="tab" aria-selected={activeTab === 'matching'} aria-controls="job-tab-panel" tabIndex={activeTab === 'matching' ? 0 : -1}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold ${
              activeTab === 'matching'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            적합도
          </button>
          <button
            type="button"
            id="tab-prep"
            onClick={() => setActiveTab('prep')}
            role="tab" aria-selected={activeTab === 'prep'} aria-controls="job-tab-panel" tabIndex={activeTab === 'prep' ? 0 : -1}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold ${
              activeTab === 'prep'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <MessageSquareText className="h-3.5 w-3.5" />
            지원 준비
          </button>
        </div>
      </div>

      {/* Tab Body */}
      <div id="job-tab-panel" role="tabpanel" aria-labelledby={`tab-${activeTab}`} className="detail-body flex-1 overflow-y-auto">
        {activeTab === 'overview' && (
          <div className="overview-content">
            {/* Basic Info Grid */}
            <div className="quick-facts">
              <div>
                <span>근무 지역</span>
                <p className="mt-1 font-semibold text-slate-900">{job.location}</p>
              </div>
              <div>
                <span>마감일</span>
                <p className={`mt-1 font-semibold ${deadline === 'expired' ? 'text-rose-700' : 'text-slate-900'}`}>
                  {deadline === 'expired' ? '마감 · ' : ''}{job.deadline}
                </p>
              </div>
              <div>
                <span>예상 통근</span>
                <p className="mt-1 font-semibold text-slate-900">{commute.estimatedRange}</p>
              </div>
              <div>
                <span>잡플래닛</span>
                <p className="mt-1 font-semibold text-slate-900">{insight ? `${insight.rating.toFixed(1)} / 5` : '미확인'}</p>
              </div>
            </div>

            {job.quality === 'review' && <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">목록만으로 지원 적합성을 확정할 수 없어요: {job.qualityReason}. 원문 자격요건을 확인해 주세요.</p>}

            <div className="detail-accordion">
            <details open>
            <summary>통근 경로 기록 <span>{meta.commuteMinutes ? `${meta.commuteMinutes}분` : commute.label}</span></summary>
            {/* Commute from Sosaeul */}
            <div className="rounded-xl border border-slate-200 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                  <MapPin className="h-4 w-4 text-emerald-600" />
                  소새울역 기준 통근 분석
                </h3>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                  지역 기반 추정 · {commute.label} · {commute.estimatedRange}
                </span>
              </div>
              <p className="mt-2 text-[11px] text-slate-500">공고의 지역명으로 분류한 예상치입니다. 실제 통근은 정확한 주소와 출근 시간으로 확인해 주세요.</p>
              {job.address && (
                <div className="mt-3 rounded-lg bg-slate-50 p-3">
                  <p className="text-xs font-semibold text-slate-700">공고 상세 근무지 주소</p>
                  <p className="mt-1 text-sm text-slate-900">{job.address}</p>
                  {transitEmbedUrl && (
                    <iframe
                      title={`${job.company} 소새울역 출발 대중교통 경로`}
                      src={transitEmbedUrl}
                      loading="lazy"
                      referrerPolicy="strict-origin-when-cross-origin"
                      allowFullScreen
                      className="mt-3 h-[420px] w-full rounded-lg border-0 bg-white"
                    />
                  )}
                  <a href={transitMapUrl ?? '#'} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline">
                    {transitEmbedUrl ? '큰 지도에서 경로 보기' : 'Google 지도에서 소새울역 출발 대중교통 경로 보기'} <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              )}
              {!job.address && (
                <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
                  상세 근무지 주소를 확인하지 못해 경로 지도를 표시할 수 없어요. 공고 원문에서 근무지를 확인해 주세요.
                </p>
              )}
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600">
                    실측 통근 시간 (분)
                  </label>
                  <input
                    type="text"
                    value={meta.commuteMinutes}
                    onChange={(e) =>
                      update((prev) => ({
                        ...prev,
                        commuteMinutes: e.target.value,
                      }))
                    }
                    placeholder="예: 42분 (서해선+9호선)"
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-600">
                    통근 경로 / 출근 조건 메모
                  </label>
                  <input
                    type="text"
                    value={meta.commuteNote}
                    onChange={(e) =>
                      update((prev) => ({
                        ...prev,
                        commuteNote: e.target.value,
                      }))
                    }
                    placeholder="환승 횟수, 재택/유연근무 여부 등"
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>
            </details>

            <details>
            <summary>기업 정보·평점 <span>{insight ? `리뷰 ${insight.reviewCount}건` : '확인 필요'}</span></summary>
            <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-bold text-slate-900">잡플래닛 확인 정보</h4>
                {insight && <span className="text-slate-500">확인일 {insight.checkedAt}</span>}
              </div>
              {insight ? (
                <div className="mt-2 grid gap-2 sm:grid-cols-3">
                  <div><div className="text-slate-500">기업 평점 · 리뷰</div><a className="font-semibold text-blue-700 underline" href={insight.reviewUrl} target="_blank" rel="noreferrer">{insight.rating.toFixed(1)} / 5 · {insight.reviewCount}건{insight.reviewCount < 5 ? ' · 표본 적음' : ''}</a></div>
                  <div><div className="text-slate-500">개발 직군 연봉</div><a className="font-semibold text-blue-700 underline" href={insight.salaryUrl} target="_blank" rel="noreferrer">{insight.developerSalary ? `${insight.developerSalary.toLocaleString()}만원` : '공개 수치 확인 불가'}</a></div>
                  <div><div className="text-slate-500">전체 직원 평균 연봉 · 참고</div><a className="font-semibold text-blue-700 underline" href={insight.salaryUrl} target="_blank" rel="noreferrer">{insight.overallSalary ? `${insight.overallSalary.toLocaleString()}만원` : '확인 불가'}</a><div className="text-[10px] text-slate-500">국민연금 기준 · 개발 직군/신입 연봉 아님</div></div>
                </div>
              ) : <p className="mt-2 text-slate-600">이 회사는 공개 정보와 정확한 회사명 대조가 아직 끝나지 않았어요. 평점·연봉을 확인 후 아래 메모에 기록해 주세요.</p>}
            </div>

            {/* Ratings: JobKorea + JobPlanet */}
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-slate-200 p-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-800">
                    잡코리아 기업 평점
                  </h4>
                  <input
                    type="text"
                    value={meta.jobkoreaRating}
                    onChange={(e) =>
                      update((prev) => ({
                        ...prev,
                        jobkoreaRating: e.target.value,
                      }))
                    }
                    placeholder="예: 3.8 / 5.0"
                    className="w-28 rounded-lg border border-slate-200 px-2.5 py-1 text-right text-xs font-semibold text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <textarea
                  rows={2}
                  value={meta.jobkoreaMemo}
                  onChange={(e) =>
                    update((prev) => ({
                      ...prev,
                      jobkoreaMemo: e.target.value,
                    }))
                  }
                  placeholder="잡코리아 기업 리뷰 요약 (연봉, 분위기, 워라밸)"
                  className="mt-2.5 w-full rounded-lg border border-slate-200 p-2.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="rounded-xl border border-slate-200 p-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-800">
                    잡플래닛 기업 평점
                  </h4>
                  <input
                    type="text"
                    value={meta.jobplanetRating}
                    onChange={(e) =>
                      update((prev) => ({
                        ...prev,
                        jobplanetRating: e.target.value,
                      }))
                    }
                    placeholder="예: 3.5 / 5.0"
                    className="w-28 rounded-lg border border-slate-200 px-2.5 py-1 text-right text-xs font-semibold text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <textarea
                  rows={2}
                  value={meta.jobplanetMemo}
                  onChange={(e) =>
                    update((prev) => ({
                      ...prev,
                      jobplanetMemo: e.target.value,
                    }))
                  }
                  placeholder="잡플래닛 장단점, 면접 후기, 경영진 평가 요약"
                  className="mt-2.5 w-full rounded-lg border border-slate-200 p-2.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>
            </details>

            {/* General Memo */}
            <details>
            <summary>공고 메모 <span>{meta.generalMemo ? '작성됨' : '비어 있음'}</span></summary>
            <div>
              <label className="block text-xs font-bold text-slate-800">
                공고 종합 메모 (기술스택, 복지, 참고 링크)
              </label>
              <textarea
                rows={4}
                value={meta.generalMemo}
                onChange={(e) =>
                  update((prev) => ({
                    ...prev,
                    generalMemo: e.target.value,
                  }))
                }
                placeholder="JD에서 눈에 띄는 요구사항, 채용 절차(코테/과제/면접), 기술블로그 링크 등을 자유롭게 기록하세요. 입력 내용은 브라우저에 자동 저장됩니다."
                className="mt-1.5 w-full rounded-xl border border-slate-200 p-3 text-xs leading-relaxed text-slate-800 focus:border-blue-500 focus:outline-none"
              />
            </div>
            </details>
            </div>
          </div>
        )}

        {activeTab === 'matching' && (
          <div className="matching-content space-y-5">
            <div className="resume-match-card">
              <div className="resume-match-heading">
                <span className={`job-match-badge is-${resumeMatch.level}`}>{resumeMatch.label}</span>
                <span>이력서 기준 1차 매칭</span>
              </div>
              <p>공고 제목·경력 표기와 이력서의 프로젝트·실무 경험을 비교했어요. 합격 가능성이나 필수요건 충족 여부는 원문 확인이 필요합니다.</p>
              <div className="resume-match-columns">
                <div>
                  <strong>연결되는 경험</strong>
                  <ul>{(resumeMatch.evidence.length ? resumeMatch.evidence : ['제목에서 확인된 직접 연결 경험 없음']).map((item) => <li key={item}>{item}</li>)}</ul>
                </div>
                <div>
                  <strong>확인할 요건</strong>
                  <ul>{resumeMatch.toCheck.map((item) => <li key={item}>{item}</li>)}</ul>
                </div>
              </div>
            </div>
            {/* Fit Score & Linked Projects */}
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-slate-200 p-4">
                <div className="text-xs font-bold text-slate-800">
                  내 판단 (수동 평가)
                </div>
                <div className="mt-2.5 flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((score) => (
                    <button
                      key={score}
                      type="button"
                      aria-label={`직무 적합도 ${score}점`}
                      onClick={() =>
                        update((prev) => ({
                          ...prev,
                          matching: { ...prev.matching, fitScore: score },
                        }))
                      }
                      className="rounded-md p-1 transition hover:bg-amber-50"
                    >
                      <Star
                        className={`h-5 w-5 ${
                          score <= meta.matching.fitScore
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-slate-300'
                        }`}
                      />
                    </button>
                  ))}
                  <span className="ml-2 text-xs font-semibold text-slate-700">
                    {meta.matching.fitScore} / 5점
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 p-4">
                <div className="text-xs font-bold text-slate-800">
                  어필할 보유 프로젝트 선택
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {USER_PROFILE.projects.map((proj) => {
                    const checked = meta.matching.linkedProjects.includes(proj.id);
                    return (
                      <button
                        key={proj.id}
                        type="button"
                        onClick={() =>
                          update((prev) => {
                            const exists = prev.matching.linkedProjects.includes(
                              proj.id
                            );
                            return {
                              ...prev,
                              matching: {
                                ...prev.matching,
                                linkedProjects: exists
                                  ? prev.matching.linkedProjects.filter(
                                      (id) => id !== proj.id
                                    )
                                  : [...prev.matching.linkedProjects, proj.id],
                              },
                            };
                          })
                        }
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                          checked
                            ? 'border-blue-500 bg-blue-50 text-blue-800'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <FolderGit2 className="h-3.5 w-3.5" />
                        {proj.id === 'kiosk-ai'
                          ? 'AI 음성 대화 키오스크'
                          : 'Emotion_ML'}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="detail-accordion">
            <details>
              <summary>어필할 강점 <span>{meta.matching.strengths.length}개</span></summary>
            {/* Strengths */}
            <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/30 p-4">
              <h4 className="text-xs font-bold text-emerald-900">
                내 강점 & 프로젝트 어필 포인트
              </h4>
              <ul className="mt-2.5 space-y-2">
                {meta.matching.strengths.map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-start justify-between gap-2 rounded-lg bg-white px-3 py-2 text-xs text-slate-800 shadow-2xs"
                  >
                    <span>• {item}</span>
                    <button
                      type="button"
                      aria-label="강점 삭제"
                      onClick={() =>
                        update((prev) => ({
                          ...prev,
                          matching: {
                            ...prev.matching,
                            strengths: prev.matching.strengths.filter(
                              (_, i) => i !== idx
                            ),
                          },
                        }))
                      }
                      className="text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>

              {/* Optional quick tags keep the working view short. */}
              <details className="skill-tags-details">
              <summary>기술 태그로 추가</summary>
              <div className="mt-3 flex flex-wrap gap-1">
                {USER_PROFILE.skillTags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => handleAddStrength(`${tag} 실전 프로젝트 적용 경험`)}
                    className="rounded-md border border-emerald-200 bg-white px-2 py-0.5 text-[11px] font-medium text-emerald-800 hover:bg-emerald-50"
                  >
                    + {tag}
                  </button>
                ))}
              </div>
              </details>

              <div className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={newStrength}
                  onChange={(e) => setNewStrength(e.target.value)}
                  onKeyDown={(e) =>
                    e.key === 'Enter' && handleAddStrength(newStrength)
                  }
                  placeholder="어필할 강점 직접 입력 후 Enter..."
                  className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs focus:border-emerald-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => handleAddStrength(newStrength)}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  추가
                </button>
              </div>
            </div>
            </details>

            <details>
              <summary>보완할 점 <span>{meta.matching.gaps.length}개</span></summary>
            {/* Gaps */}
            <div className="rounded-xl border border-amber-200/80 bg-amber-50/30 p-4">
              <h4 className="text-xs font-bold text-amber-900">
                보완점 & 지원 전 핵심 학습 포인트
              </h4>
              <ul className="mt-2.5 space-y-2">
                {meta.matching.gaps.map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-start justify-between gap-2 rounded-lg bg-white px-3 py-2 text-xs text-slate-800 shadow-2xs"
                  >
                    <span>• {item}</span>
                    <button
                      type="button"
                      aria-label="보완점 삭제"
                      onClick={() =>
                        update((prev) => ({
                          ...prev,
                          matching: {
                            ...prev.matching,
                            gaps: prev.matching.gaps.filter((_, i) => i !== idx),
                          },
                        }))
                      }
                      className="text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>

              <div className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={newGap}
                  onChange={(e) => setNewGap(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAddGap()}
                  placeholder="보완할 기술/코드 이해 포인트 입력 후 Enter..."
                  className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs focus:border-amber-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddGap}
                  className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  추가
                </button>
              </div>
            </div>
            </details>

            {/* Strategy summary */}
            <details>
              <summary>지원 전략 메모 <span>{meta.matching.summary ? '작성됨' : '비어 있음'}</span></summary>
            <div>
              <label className="block text-xs font-bold text-slate-800">
                맞춤 지원 전략 & 자소서/포트폴리오 강조 포인트
              </label>
              <textarea
                rows={3}
                value={meta.matching.summary}
                onChange={(e) =>
                  update((prev) => ({
                    ...prev,
                    matching: { ...prev.matching, summary: e.target.value },
                  }))
                }
                placeholder="이 공고에 맞춰 포트폴리오 첫 페이지에 어떤 프로젝트와 트러블슈팅을 전면 배치할지 정리하세요."
                className="mt-1.5 w-full rounded-xl border border-slate-200 p-3 text-xs leading-relaxed text-slate-800 focus:border-blue-500 focus:outline-none"
              />
            </div>
            </details>
            </div>
          </div>
        )}

        {activeTab === 'prep' && (
          <div className="space-y-6">
            {/* Checklist */}
            <div className="rounded-xl border border-slate-200 p-4">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-slate-900">
                  직무별 준비 체크리스트
                </h4>
                <span className="text-xs font-semibold text-blue-700">
                  {doneCount} / {meta.checklist.length} 완료 ({checkPct}%)
                </span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-blue-600 transition-all duration-300"
                  style={{ width: `${checkPct}%` }}
                />
              </div>

              <div className="mt-3 space-y-2">
                {meta.checklist.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-start justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2"
                  >
                    <button
                      type="button"
                      aria-label={`${item.text} ${item.done ? '완료 취소' : '완료'}`}
                      onClick={() =>
                        update((prev) => ({
                          ...prev,
                          checklist: prev.checklist.map((c) =>
                            c.id === item.id ? { ...c, done: !c.done } : c
                          ),
                        }))
                      }
                      className="flex flex-1 items-start gap-2 text-left text-xs"
                    >
                      {item.done ? (
                        <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                      ) : (
                        <Square className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                      )}
                      <span
                        className={
                          item.done
                            ? 'text-slate-400 line-through'
                            : 'text-slate-800'
                        }
                      >
                        {item.text}
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-label={`${item.text} 삭제`}
                      onClick={() =>
                        update((prev) => ({
                          ...prev,
                          checklist: prev.checklist.filter(
                            (c) => c.id !== item.id
                          ),
                        }))
                      }
                      className="text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={newCheckText}
                  onChange={(e) => setNewCheckText(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAddChecklist()}
                  placeholder="새 준비 항목 입력 후 Enter..."
                  className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddChecklist}
                  className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  항목 추가
                </button>
              </div>
            </div>

            <div className="detail-accordion">
            <details>
              <summary>면접 질문·답변 <span>{meta.interviewNotes.length}개</span></summary>
            {/* Interview Notes */}
            <div className="space-y-3">
              <h4 className="text-sm font-bold text-slate-900">
                예상 면접 질문 & 답변 초안
              </h4>

              {meta.interviewNotes.map((qa) => (
                <div
                  key={qa.id}
                  className="rounded-xl border border-slate-200 bg-white p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
                        {qa.category}
                      </span>
                      <p className="text-xs font-bold text-slate-900">
                        Q. {qa.question}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label={`${qa.question} 삭제`}
                      onClick={() =>
                        update((prev) => ({
                          ...prev,
                          interviewNotes: prev.interviewNotes.filter(
                            (item) => item.id !== qa.id
                          ),
                        }))
                      }
                      className="text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <textarea
                    rows={3}
                    value={qa.answer}
                    onChange={(e) =>
                      update((prev) => ({
                        ...prev,
                        interviewNotes: prev.interviewNotes.map((item) =>
                          item.id === qa.id
                            ? { ...item, answer: e.target.value }
                            : item
                        ),
                      }))
                    }
                    placeholder="STAR 기법(상황-과제-행동-결과) 또는 핵심 코드/아키텍처 근거를 중심으로 답변 초안을 작성하세요."
                    className="mt-2.5 w-full rounded-lg border border-slate-200 bg-slate-50/60 p-2.5 text-xs leading-relaxed text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
                  />
                </div>
              ))}

              {/* Add new question */}
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-3">
                <div className="flex flex-wrap gap-2">
                  <select
                    value={newQaCategory}
                    onChange={(e) =>
                      setNewQaCategory(
                        e.target.value as InterviewQA['category']
                      )
                    }
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
                  >
                    <option value="프로젝트">프로젝트</option>
                    <option value="기술/CS">기술/CS</option>
                    <option value="직무/역량">직무/역량</option>
                    <option value="인성/협업">인성/협업</option>
                  </select>
                  <input
                    type="text"
                    value={newQuestion}
                    onChange={(e) => setNewQuestion(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleAddQA()}
                    placeholder="새 예상 면접 질문 입력..."
                    className="min-w-[220px] flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddQA}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    질문 추가
                  </button>
                </div>
              </div>
            </div>
            </details>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
