import { FormEvent, useState } from 'react';
import { X } from 'lucide-react';
import { RawScrapedJob } from '../types/job';

interface AddJobModalProps {
  open: boolean;
  onClose: () => void;
  onAdd: (job: RawScrapedJob) => void;
}

export function AddJobModal({ open, onClose, onAdd }: AddJobModalProps) {
  const [company, setCompany] = useState('');
  const [title, setTitle] = useState('');
  const [source, setSource] = useState('직접추가');
  const [employmentType, setEmploymentType] = useState('신입/인턴');
  const [location, setLocation] = useState('서울 영등포구');
  const [deadline, setDeadline] = useState('채용시');
  const [url, setUrl] = useState('');
  const [keyword, setKeyword] = useState('직접 등록');

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!company.trim() || !title.trim()) return;

    const now = new Date();
    const formatted = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    const job: RawScrapedJob = {
      id: `manual-${Date.now()}`,
      company: company.trim(),
      title: title.trim(),
      source,
      employmentType: employmentType.trim() || '신입/인턴',
      location: location.trim() || '위치 미상',
      deadline: deadline.trim() || '채용시',
      url: url.trim() || `manual://${Date.now()}`,
      status: '관심',
      keyword: keyword.trim() || '직접 등록',
      scrapedAt: formatted,
    };

    onAdd(job);
    setCompany('');
    setTitle('');
    setUrl('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h3 className="text-base font-bold text-slate-900">
            새 공고 직접 추가
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 p-5 text-xs">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block font-semibold text-slate-700">
                회사명 *
              </label>
              <input
                required
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="예: (주)OOO"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700">출처</label>
              <select
                value={source}
                onChange={(e) => setSource(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 focus:border-indigo-500 focus:outline-none"
              >
                <option value="직접추가">직접추가</option>
                <option value="사람인">사람인</option>
                <option value="잡코리아">잡코리아</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700">
              공고 제목 *
            </label>
            <input
              required
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="예: AI 에이전트 백엔드 개발자 (채용전환형 인턴)"
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block font-semibold text-slate-700">근무지</label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="예: 서울 강남구"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700">
                고용형태
              </label>
              <input
                type="text"
                value={employmentType}
                onChange={(e) => setEmploymentType(e.target.value)}
                placeholder="신입/인턴"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700">마감일</label>
              <input
                type="text"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                placeholder="~ 12/31(목)"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block font-semibold text-slate-700">
                원문 URL
              </label>
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://..."
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700">
                키워드 태그
              </label>
              <input
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="예: AI 에이전트"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-4 py-2 font-medium text-slate-600 hover:bg-slate-50"
            >
              취소
            </button>
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700"
            >
              공고 추가
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
