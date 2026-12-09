import { FormEvent, useEffect, useState } from 'react';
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
  const [url, setUrl] = useState('');
  const [location, setLocation] = useState('');
  const [source, setSource] = useState('직접추가');
  const [employmentType, setEmploymentType] = useState('신입/인턴');
  const [deadline, setDeadline] = useState('채용시');
  const [keyword, setKeyword] = useState('직접 등록');

  useEffect(() => {
    if (!open) return;
    const onEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onEscape);
    return () => document.removeEventListener('keydown', onEscape);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!company.trim() || !title.trim()) return;
    const now = new Date();
    const formatted = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    onAdd({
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
    });
    setCompany(''); setTitle(''); setUrl(''); setLocation('');
    onClose();
  };

  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="add-job-modal" role="dialog" aria-modal="true" aria-labelledby="add-job-title">
      <div className="modal-head"><div><h2 id="add-job-title">공고 추가</h2><p>관심 있는 공고를 직접 저장해요.</p></div><button type="button" onClick={onClose} className="modal-close" aria-label="닫기"><X size={20} /></button></div>
      <form onSubmit={handleSubmit} className="modal-form">
        <div className="modal-field"><label htmlFor="manual-company">회사명 <span>*</span></label><input id="manual-company" required autoFocus value={company} onChange={(event) => setCompany(event.target.value)} placeholder="회사명" /></div>
        <div className="modal-field"><label htmlFor="manual-title">공고 제목 <span>*</span></label><input id="manual-title" required value={title} onChange={(event) => setTitle(event.target.value)} placeholder="예: AI 에이전트 백엔드 개발자" /></div>
        <div className="modal-field"><label htmlFor="manual-url">공고 링크</label><input id="manual-url" type="url" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://..." /></div>
        <div className="modal-field"><label htmlFor="manual-location">근무지</label><input id="manual-location" value={location} onChange={(event) => setLocation(event.target.value)} placeholder="예: 서울 강남구" /></div>
        <details className="modal-more"><summary>추가 정보 입력</summary><div className="modal-more-grid">
          <div className="modal-field"><label htmlFor="manual-source">채용 사이트</label><select id="manual-source" value={source} onChange={(event) => setSource(event.target.value)}><option value="직접추가">직접추가</option><option value="사람인">사람인</option><option value="잡코리아">잡코리아</option><option value="점핏">점핏</option><option value="인크루트">인크루트</option></select></div>
          <div className="modal-field"><label htmlFor="manual-type">고용 형태</label><input id="manual-type" value={employmentType} onChange={(event) => setEmploymentType(event.target.value)} /></div>
          <div className="modal-field"><label htmlFor="manual-deadline">마감일</label><input id="manual-deadline" value={deadline} onChange={(event) => setDeadline(event.target.value)} /></div>
          <div className="modal-field"><label htmlFor="manual-keyword">키워드</label><input id="manual-keyword" value={keyword} onChange={(event) => setKeyword(event.target.value)} /></div>
        </div></details>
        <div className="modal-actions"><button type="button" className="button button-secondary" onClick={onClose}>취소</button><button type="submit" className="button button-primary">공고 저장</button></div>
      </form>
    </div>
  </div>;
}
