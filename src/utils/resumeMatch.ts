import type { RawScrapedJob } from '../types/job';

export type ResumeMatchLevel = 'high' | 'related' | 'check';

export interface ResumeMatch {
  level: ResumeMatchLevel;
  label: string;
  reason: string;
  evidence: string[];
  toCheck: string[];
}

/** 공개 검색 카드의 제목과 경력 표기만으로 만드는 보수적인 1차 연관도. */
export function assessResumeMatch(job: RawScrapedJob): ResumeMatch {
  const title = job.title.toLowerCase();
  const career = job.employmentType.toLowerCase();
  const evidence: string[] = [];
  const toCheck: string[] = [];

  const has = (pattern: RegExp) => pattern.test(title);
  const agent = has(/agent|에이전트|llm|langgraph|생성형/);
  const voice = has(/음성|speech|stt|tts|realtime|실시간 대화/);
  const backend = has(/백엔드|backend|spring|fastapi|서버 개발/);
  const web = has(/웹 개발|웹개발|프론트엔드|frontend|react|typescript|javascript|jsp/);
  const ml = has(/머신러닝|딥러닝|pytorch|m\/l|\bml\b|모델|감정인식/);
  const cloud = has(/aws|클라우드|cloud|docker|인프라/);
  const ai = has(/\bai\b|인공지능/);
  const developer = has(/개발|엔지니어|engineer|developer|backend|frontend/);

  if (voice) evidence.push('음성 AI 키오스크 프로젝트');
  if (agent) evidence.push('LangGraph·AI 에이전트 프로젝트');
  if (backend) evidence.push('Spring·FastAPI 백엔드 프로젝트');
  if (web) evidence.push('React·TypeScript 웹 프로젝트');
  if (ml) evidence.push('Python 감정인식 모델 프로젝트');
  if (cloud) evidence.push('AWS 인프라 실무 5개월');
  if (ai && !agent && !voice && !ml) evidence.push('AI 서비스·모델 프로젝트');

  if (has(/jsp/)) toCheck.push('JSP 실무 요건');
  if (has(/지식그래프/)) toCheck.push('지식그래프 경험 요건');
  if (has(/금융|리서치/)) toCheck.push('금융 도메인 요건');
  if (/경력[^(]*\(?[1-9]년|[1-9]년↑/.test(career)) toCheck.push('신입 지원 범위');
  toCheck.push('공고 원문의 필수 기술·역할');

  const strongOverlap = voice || agent || (backend && ai) || (backend && cloud) || (ml && ai);
  const needsReview = job.quality === 'review' || !developer;
  const level: ResumeMatchLevel = needsReview
    ? 'check'
    : strongOverlap
      ? 'high'
      : evidence.length > 0
        ? 'related'
        : 'check';

  const label = level === 'high' ? '프로젝트 연관 높음' : level === 'related' ? '직무 방향 일치' : '요건 확인 먼저';
  const reason = needsReview
    ? '제목만으로 개발 직무·지원 요건을 확정하기 어려움'
    : evidence[0] || '이력서와 연결되는 기술이 제목에 드러나지 않음';

  return { level, label, reason, evidence, toCheck };
}
