import { useQuery } from '@tanstack/react-query';

import { healthQueries } from '../api/queries/health-queries';
import { toMessage } from '../api/error-messages';

// 임시 첫 화면. M2에서 층 보기 페이지로 바뀐다.
export function HomePage() {
  const health = useQuery(healthQueries.status());

  let label = '서버 확인 중…';
  if (health.isSuccess) label = '서버 연결 정상';
  if (health.isError) label = toMessage(health.error);

  return (
    <main className="mx-auto max-w-md p-6">
      <h1 className="text-2xl font-bold text-walnut">아이소룸</h1>
      <p className="mt-2 text-muted-foreground">{label}</p>
    </main>
  );
}
