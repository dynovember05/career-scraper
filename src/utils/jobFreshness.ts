import { RawScrapedJob } from '../types/job';

export function deadlineState(job: RawScrapedJob): 'expired' | 'open' | 'unknown' {
  if (!job.deadlineDate || !/^\d{4}-\d{2}-\d{2}$/.test(job.deadlineDate)) return 'unknown';
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date());
  return job.deadlineDate < today ? 'expired' : 'open';
}
