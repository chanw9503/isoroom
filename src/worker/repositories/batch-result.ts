import { AppError } from '../errors/app-error';

/**
 * batch 결과 한 칸에서 바뀐 줄 수. D1은 실행 문장마다 `{ meta: { changes } }`를 돌려준다.
 * 모양이 다르면 0이 아니라 에러로 본다 (조용히 "안 바뀜"으로 처리하지 않게).
 */
export function changesOf(result: unknown): number {
  const changes = (result as { meta?: { changes?: unknown } } | undefined)?.meta?.changes;
  if (typeof changes !== 'number') throw new AppError('INTERNAL');
  return changes;
}
