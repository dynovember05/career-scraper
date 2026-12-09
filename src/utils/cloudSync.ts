import { createClient } from '@supabase/supabase-js';
import type { LocalStoreData, RawScrapedJob, UserJobMeta } from '../types/job';
import { canonicalizeUrl } from './jobHelpers';

const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();

export const cloud = url && publishableKey
  ? createClient(url, publishableKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  : null;

function timestamp(value?: string): number {
  const parsed = Date.parse(value ?? '');
  return Number.isFinite(parsed) ? parsed : 0;
}

export function mergeStores(local: LocalStoreData, remote: LocalStoreData): LocalStoreData {
  const metaByUrl: Record<string, UserJobMeta> = { ...remote.metaByUrl };
  for (const [url, meta] of Object.entries(local.metaByUrl)) {
    if (!metaByUrl[url] || timestamp(meta.updatedAt) >= timestamp(metaByUrl[url].updatedAt)) {
      metaByUrl[url] = meta;
    }
  }

  const deletedManualUrls = { ...remote.deletedManualUrls };
  for (const [url, deletedAt] of Object.entries(local.deletedManualUrls ?? {})) {
    if (timestamp(deletedAt) >= timestamp(deletedManualUrls[url])) deletedManualUrls[url] = deletedAt;
  }

  const manualByUrl = new Map<string, RawScrapedJob>();
  for (const job of [...remote.manualJobs, ...local.manualJobs]) {
    const key = canonicalizeUrl(job.url) || job.id;
    if (!key) continue;
    const existing = manualByUrl.get(key);
    if (!existing || timestamp(job.scrapedAt) >= timestamp(existing.scrapedAt)) manualByUrl.set(key, job);
  }
  const manualJobs = [...manualByUrl.entries()]
    .filter(([key, job]) => timestamp(job.scrapedAt) > timestamp(deletedManualUrls[key]))
    .map(([, job]) => job)
    .sort((a, b) => timestamp(b.scrapedAt) - timestamp(a.scrapedAt));

  return { version: 1, metaByUrl, manualJobs, deletedManualUrls };
}

export async function readCloudStore(userId: string): Promise<LocalStoreData | null> {
  if (!cloud) return null;
  const { data, error } = await cloud
    .from('user_dashboards')
    .select('data')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  if (!data?.data) return null;
  const value = data.data as Partial<LocalStoreData>;
  return {
    version: 1,
    metaByUrl: value.metaByUrl ?? {},
    manualJobs: Array.isArray(value.manualJobs) ? value.manualJobs : [],
    deletedManualUrls: value.deletedManualUrls ?? {},
  };
}

export async function writeCloudStore(userId: string, store: LocalStoreData): Promise<void> {
  if (!cloud) return;
  const { error } = await cloud
    .from('user_dashboards')
    .upsert({ user_id: userId, data: store }, { onConflict: 'user_id' });
  if (error) throw error;
}
