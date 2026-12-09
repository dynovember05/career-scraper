import { FormEvent, useState } from 'react';
import { Cloud, LogOut } from 'lucide-react';

export type CloudStatus = 'local' | 'loading' | 'saving' | 'saved' | 'error';

interface CloudSyncPanelProps {
  configured: boolean;
  email: string | null;
  status: CloudStatus;
  error: string | null;
  onSignIn: (email: string) => Promise<void>;
  onSignOut: () => Promise<void>;
  onRefresh: () => Promise<void>;
}

export function CloudSyncPanel({ configured, email, status, error, onSignIn, onSignOut, onRefresh }: CloudSyncPanelProps) {
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!input.trim()) return;
    setBusy(true);
    setSent(false);
    try {
      await onSignIn(input.trim());
      setSent(true);
    } catch {
      setSent(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="drawer-section cloud-sync-section">
      <h2><Cloud size={16} /> 메모 동기화</h2>
      {!configured ? (
        <p>Supabase 연결 설정이 필요합니다. 지금은 이 기기에 저장돼요.</p>
      ) : email ? (
        <>
          <p><strong>{email}</strong> · {status === 'saving' ? '저장 중' : status === 'loading' ? '불러오는 중' : status === 'error' ? '동기화 오류' : '동기화됨'}</p>
          <div className="cloud-sync-actions">
            <button type="button" className="button button-secondary" onClick={() => void onRefresh()} disabled={status === 'loading'}>다시 동기화</button>
            <button type="button" className="button button-quiet" onClick={() => void onSignOut()}><LogOut size={15} /> 로그아웃</button>
          </div>
        </>
      ) : (
        <>
          <p>이메일로 로그인하면 공고 메모를 다른 기기에서도 볼 수 있어요.</p>
          <form className="cloud-sync-form" onSubmit={submit}>
            <input type="email" autoComplete="email" value={input} onChange={(event) => setInput(event.target.value)} placeholder="이메일 주소" required aria-label="동기화용 이메일" />
            <button type="submit" className="button button-primary" disabled={busy}>{busy ? '보내는 중' : '로그인 링크 받기'}</button>
          </form>
          {sent && <p role="status">메일함에서 로그인 링크를 열어 주세요.</p>}
        </>
      )}
      {error && <p className="cloud-sync-error" role="alert">{error}</p>}
    </div>
  );
}
