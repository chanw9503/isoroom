import type { ErrorComponentProps } from '@tanstack/react-router';

import { ApiError } from '../api/api-client';
import { toMessage } from '../api/error-messages';
import { Button } from '../components/ui/button';

/** 페이지 필수 데이터를 못 불러왔을 때. 서버 메시지 대신 코드별 문구와 문의 코드만 보여준다. */
export function RouteErrorState({ error, reset }: ErrorComponentProps) {
  const requestId = error instanceof ApiError ? error.requestId : null;

  return (
    <main className="mx-auto max-w-md p-6" role="alert">
      <h1 className="text-xl font-bold">{toMessage(error)}</h1>
      {requestId && <p className="mt-2 text-sm text-muted-foreground">문의 코드: {requestId}</p>}
      <Button className="mt-6" onClick={reset}>
        다시 시도
      </Button>
    </main>
  );
}
