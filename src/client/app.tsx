import { useEffect, useState } from 'react';

type Status = 'checking' | 'ok' | 'failed';

const LABEL: Record<Status, string> = {
  checking: '서버 확인 중…',
  ok: '서버 연결 정상',
  failed: '서버에 연결할 수 없어요',
};

// 임시 화면. 작업 5에서 쿼리 클라이언트와 라우터로 바꾼다.
export function App() {
  const [status, setStatus] = useState<Status>('checking');

  useEffect(() => {
    fetch('/api/health')
      .then((res) => setStatus(res.ok ? 'ok' : 'failed'))
      .catch(() => setStatus('failed'));
  }, []);

  return (
    <main className="mx-auto max-w-md p-6">
      <h1 className="text-2xl font-bold text-walnut">아이소룸</h1>
      <p className="mt-2 text-muted-foreground">{LABEL[status]}</p>
    </main>
  );
}
