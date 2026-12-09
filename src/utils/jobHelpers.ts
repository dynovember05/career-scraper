import {
  ChecklistItem,
  CommuteAssessment,
  InterviewQA,
  JOB_STATUSES,
  JobItem,
  JobStatus,
  LocalStoreData,
  RawScrapedJob,
  UserJobMeta,
} from '../types/job';
import { assessResumeMatch } from './resumeMatch';

export const STORAGE_KEY = 'devprep_hub_store_v1';

export function canonicalizeUrl(url: string): string {
  if (!url) return '';
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    if (host.includes('saramin.co.kr')) {
      const recIdx = parsed.searchParams.get('rec_idx');
      if (recIdx) {
        return `https://www.saramin.co.kr/zf_user/jobs/relay/view?rec_idx=${recIdx}`;
      }
    }
    if (host.includes('jobkorea.co.kr')) {
      return `${parsed.protocol}//${host}${parsed.pathname.replace(/\/$/, '')}`;
    }
    if (host === 'jumpit.saramin.co.kr') {
      const match = parsed.pathname.match(/^\/position\/(\d+)/);
      if (match) return `https://jumpit.saramin.co.kr/position/${match[1]}`;
    }
    if (host.endsWith('incruit.com')) {
      const job = parsed.searchParams.get('job');
      if (job) return `https://job.incruit.com/jobdb_info/jobpost.asp?job=${job}`;
    }
    if (host === 'rallit.com' || host === 'www.rallit.com') {
      const match = parsed.pathname.match(/^\/positions\/(\d+)/);
      if (match) return `https://www.rallit.com/positions/${match[1]}`;
    }
    return `${parsed.protocol}//${host}${parsed.pathname}${parsed.search}`;
  } catch {
    return url.trim();
  }
}

export function normalizeStatus(status: string): JobStatus {
  if ((JOB_STATUSES as string[]).includes(status)) {
    return status as JobStatus;
  }
  return '관심';
}

export function evaluateCommuteFromSosaeul(location: string): CommuteAssessment {
  const loc = location || '';

  const optimalZones = [
    '부천',
    '광명',
    '강서구',
    '구로구',
    '금천구',
    '양천구',
    '영등포구',
    '마포구',
    '동작구',
    '관악구',
    '서대문구',
    '용산구',
    '중구',
    '종로구',
  ];

  const acceptableZones = [
    '서초구',
    '강남구',
    '송파구',
    '성동구',
    '광진구',
    '강동구',
    '은평구',
    '성북구',
    '동대문구',
    '인천',
    '김포',
    '안양',
    '과천',
    '고양',
    '서울 전체',
    '서울',
  ];

  if (optimalZones.some((z) => loc.includes(z))) {
    return {
      tier: 'optimal',
      label: '통근 우수',
      estimatedRange: '약 25~45분',
      hint: '소새울역(서해선) -> 김포공항/부천종합운동장/대곡 환승으로 서울 서부권 직결 권역',
    };
  }

  if (acceptableZones.some((z) => loc.includes(z))) {
    return {
      tier: 'acceptable',
      label: '통근 가능',
      estimatedRange: '약 50~70분',
      hint: '서해선 + 9호선/7호선/2호선 환승 기준 강남·서초·수도권 서부 통근 가능 권역',
    };
  }

  if (!loc || loc.includes('미상')) {
    return {
      tier: 'unknown',
      label: '위치 확인',
      estimatedRange: '미확인',
      hint: '원문 공고에서 정확한 근무지 주소를 확인해 주세요.',
    };
  }

  return {
    tier: 'far',
    label: '원거리 주의',
    estimatedRange: '75분 이상 예상',
    hint: '소새울역 기준 희망 통근 권역(서울 서부~강남권) 외 지역입니다. 원격/하이브리드 여부를 확인하세요.',
  };
}

function isAiJob(job: RawScrapedJob): boolean {
  const text = `${job.title} ${job.keyword}`.toLowerCase();
  return (
    text.includes('ai') ||
    text.includes('llm') ||
    text.includes('에이전트') ||
    text.includes('agent') ||
    text.includes('ml') ||
    text.includes('음성') ||
    text.includes('생성형')
  );
}

export function createDefaultUserMeta(job: RawScrapedJob): UserJobMeta {
  const aiFocused = isAiJob(job);
  const commute = evaluateCommuteFromSosaeul(job.location);

  const defaultStrengths = aiFocused
    ? [
        'LangGraph 기반 AI 점원형 음성 대화 키오스크 팀장 및 시스템 통합 경험',
        'FastAPI + Spring 멀티 백엔드 및 Realtime 음성 파이프라인 구축',
        'Python 기반 얼굴 랜드마크(478좌표) 감정 분류 모델(Emotion_ML) 프로젝트 경험',
      ]
    : [
        'React/TypeScript + Spring + FastAPI 풀스택·백엔드 통합 아키텍처 경험',
        'Docker 및 AWS 배포 파이프라인 구성 및 팀장으로서 프로젝트 리딩',
        'AI 기능(LangGraph/LLM)을 서비스 백엔드에 접목할 수 있는 확장 역량',
      ];

  const defaultGaps = aiFocused
    ? [
        'AI 코딩 도구로 작성한 LangGraph/FastAPI 핵심 로직을 코드 라인 단위로 설명할 수 있도록 복습',
        'LLM 평가 지표(정확도, 지연시간, 비용 최적화) 및 RAG/Agent 예외 처리 정리',
      ]
    : [
        'AI 코딩 도구로 구현한 Spring/FastAPI 코드의 동작 원리와 DB 트랜잭션·예외 처리 직접 수정 연습',
        '공고 요구 기술스택(Java/Spring 또는 Python)의 CS 기초 및 SQL 튜닝 정리',
      ];

  const defaultChecklist: ChecklistItem[] = [
    {
      id: 'chk-1',
      text: '공고 JD 핵심 자격요건·우대사항 정리 및 키워드 매핑',
      done: false,
    },
    {
      id: 'chk-2',
      text: '기업 정보 조사 (잡코리아·잡플래닛 평점, 서비스/제품, 기술블로그 확인)',
      done: false,
    },
    {
      id: 'chk-3',
      text: aiFocused
        ? 'AI 키오스크(LangGraph·FastAPI) 아키텍처 및 트러블슈팅 1분 요약 준비'
        : 'AI 키오스크(Spring·FastAPI·Docker) 백엔드 설계 및 API 흐름 정리',
      done: false,
    },
    {
      id: 'chk-4',
      text: '핵심 코드 직접 리딩 및 라이브 수정 가능 수준으로 복습 (GitHub 코드 리뷰)',
      done: false,
    },
    {
      id: 'chk-5',
      text: '이력서·포트폴리오 직무 맞춤 수정 후 지원 완료',
      done: false,
    },
  ];

  const defaultInterviewNotes: InterviewQA[] = [
    {
      id: 'qa-1',
      category: '프로젝트',
      question:
        'AI 점원형 음성 대화 키오스크에서 팀장으로서 전체 구조를 어떻게 설계했고, 가장 어려웠던 통합 이슈는 무엇인가요?',
      answer: '',
    },
    {
      id: 'qa-2',
      category: '직무/역량',
      question:
        'AI 코딩 도구를 활용해 개발할 때 생성된 코드의 품질과 본인 이해도를 어떻게 검증하고 보완하나요?',
      answer: '',
    },
    {
      id: 'qa-3',
      category: '기술/CS',
      question: aiFocused
        ? 'LangGraph에서 에이전트 상태 관리와 도구 호출 흐름을 어떻게 구성했으며, 지연시간(Latency)은 어떻게 줄였나요?'
        : 'Spring과 FastAPI를 함께 사용한 이유는 무엇이며, 두 서버 간 통신 및 에러 처리는 어떻게 설계했나요?',
      answer: '',
    },
  ];

  const linkedProjects = aiFocused ? ['kiosk-ai', 'emotion-ml'] : ['kiosk-ai'];
  const matchLevel = assessResumeMatch(job).level;
  const fitScore = matchLevel === 'high' ? 4 : matchLevel === 'related' ? 3 : 2;

  return {
    status: normalizeStatus(job.status),
    commuteMinutes: '',
    commuteNote: commute.hint,
    jobkoreaRating: '',
    jobkoreaMemo: '',
    jobplanetRating: '',
    jobplanetMemo: '',
    generalMemo: '',
    matching: {
      fitScore,
      linkedProjects,
      strengths: defaultStrengths,
      gaps: defaultGaps,
      summary: '',
    },
    checklist: defaultChecklist,
    interviewNotes: defaultInterviewNotes,
    updatedAt: new Date().toISOString(),
  };
}

export function loadLocalStore(): LocalStoreData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { version: 1, metaByUrl: {}, manualJobs: [], deletedManualUrls: {} };
    }
    const parsed = JSON.parse(raw) as Partial<LocalStoreData>;
    return {
      version: 1,
      metaByUrl: parsed.metaByUrl ?? {},
      manualJobs: Array.isArray(parsed.manualJobs) ? parsed.manualJobs : [],
      deletedManualUrls: parsed.deletedManualUrls ?? {},
    };
  } catch {
    return { version: 1, metaByUrl: {}, manualJobs: [], deletedManualUrls: {} };
  }
}

export function saveLocalStore(store: LocalStoreData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch (e) {
    console.error('localStorage 저장 실패:', e);
  }
}

export function mergeJobsWithStore(
  scrapedJobs: RawScrapedJob[],
  store: LocalStoreData
): JobItem[] {
  const seen = new Set<string>();
  const result: JobItem[] = [];

  const appendJob = (raw: RawScrapedJob, isManual: boolean) => {
    const canon = canonicalizeUrl(raw.url) || raw.id;
    if (!canon || seen.has(canon)) return;
    seen.add(canon);

    const savedMeta = store.metaByUrl[canon];
    const meta = savedMeta
      ? {
          ...createDefaultUserMeta(raw),
          ...savedMeta,
          matching: {
            ...createDefaultUserMeta(raw).matching,
            ...(savedMeta.matching ?? {}),
          },
        }
      : createDefaultUserMeta(raw);

    result.push({
      ...raw,
      canonicalUrl: canon,
      isManual,
      meta,
    });
  };

  for (const job of store.manualJobs) {
    appendJob(job, true);
  }
  for (const job of scrapedJobs) {
    appendJob(job, false);
  }

  return result;
}
