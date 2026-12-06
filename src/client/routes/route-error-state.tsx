import { useQueryErrorResetBoundary } from '@tanstack/react-query';
import { useRouter, type ErrorComponentProps } from '@tanstack/react-router';
import { useEffect } from 'react';

import { ApiError } from '../api/api-client';
import { toMessage } from '../api/error-messages';
import { Button } from '../components/ui/button';

/** 페이지 필수 데이터를 못 불러왔을 때. 서버 메시지 대신 코드별 문구와 문의 코드만 보여준다. */
export function RouteErrorState({ error }: ErrorComponentProps) {
  const router = useRouter();
  const queryErrorReset = useQueryErrorResetBoundary();
  const requestId = error instanceof ApiError ? error.requestId : null;

  // useSuspenseQuery가 실패를 기억하지 않게 해서, 다시 시도할 때 새로 불러오게 한다
  useEffect(() => {
    queryErrorReset.reset();
  }, [queryErrorReset]);

  return (
    <main className="mx-auto max-w-md p-6" role="alert">
      <h1 className="text-xl font-bold">{toMessage(error)}</h1>
      {requestId && <p className="mt-2 text-sm text-muted-foreground">문의 코드: {requestId}</p>}
      {/* reset()만으로는 실패한 loader가 다시 돌지 않는다. invalidate가 loader를 다시 실행한다 */}
      <Button className="mt-6" onClick={() => void router.invalidate()}>
        다시 시도
      </Button>
    </main>
  );
}
