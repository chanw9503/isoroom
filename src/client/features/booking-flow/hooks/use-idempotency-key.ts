import { useCallback, useRef } from 'react';

/**
 * 신청 한 번의 중복 방지 키. 같은 내용을 다시 보내면(다시 시도) 같은 키, 내용이 바뀌면 새 키.
 * mutationFn 밖에서 만든다 (.claude/rules/data-fetching.md).
 */
export function useIdempotencyKey() {
  const last = useRef<{ content: string; key: string } | null>(null);
  return useCallback((content: unknown): string => {
    const serialized = JSON.stringify(content);
    if (last.current?.content !== serialized) {
      last.current = { content: serialized, key: crypto.randomUUID() };
    }
    return last.current.key;
  }, []);
}
