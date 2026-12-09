export type JobStatus =
  | '관심'
  | '준비중'
  | '지원완료'
  | '서류합격'
  | '면접'
  | '최종합격'
  | '보류';

export const JOB_STATUSES: JobStatus[] = [
  '관심',
  '준비중',
  '지원완료',
  '서류합격',
  '면접',
  '최종합격',
  '보류',
];

export interface RawScrapedJob {
  id: string;
  company: string;
  title: string;
  source: string;
  employmentType: string;
  location: string;
  address?: string;
  deadline: string;
  url: string;
  status: string;
  keyword: string;
  scrapedAt: string;
  deadlineDate?: string | null;
  quality?: 'matched' | 'review' | 'exclude';
  qualityReason?: string;
}

export interface ScrapeStatus {
  checkedAt: string;
  freshCount: number;
  dataPreserved: boolean;
  sources: Record<string, { attempts: number; fetched: number; accepted: number; errors: string[] }>;
}

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface InterviewQA {
  id: string;
  category: '프로젝트' | '기술/CS' | '직무/역량' | '인성/협업';
  question: string;
  answer: string;
}

export interface SpecMatchNote {
  fitScore: number; // 1 ~ 5
  linkedProjects: string[]; // project ids
  strengths: string[];
  gaps: string[];
  summary: string;
}

export interface UserJobMeta {
  status: JobStatus;
  commuteMinutes: string;
  commuteNote: string;
  jobkoreaRating: string;
  jobkoreaMemo: string;
  jobplanetRating: string;
  jobplanetMemo: string;
  generalMemo: string;
  matching: SpecMatchNote;
  checklist: ChecklistItem[];
  interviewNotes: InterviewQA[];
  updatedAt: string;
}

export interface JobItem extends RawScrapedJob {
  canonicalUrl: string;
  isManual?: boolean;
  meta: UserJobMeta;
}

export interface LocalStoreData {
  version: number;
  metaByUrl: Record<string, UserJobMeta>;
  manualJobs: RawScrapedJob[];
  deletedManualUrls?: Record<string, string>;
}

export type CommuteTier = 'optimal' | 'acceptable' | 'far' | 'unknown';

export interface CommuteAssessment {
  tier: CommuteTier;
  label: string;
  estimatedRange: string;
  hint: string;
}
