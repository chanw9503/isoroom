import { Check, Copy } from 'lucide-react';
import { useRef } from 'react';

import { Button } from '@client/shared/ui/button';

import type { useCopy } from '@client/shared/hooks/use-copy';

export type CopyRowProps = {
  term: string;
  value: string;
  copier: ReturnType<typeof useCopy>;
  /** 값을 크게 (계좌번호처럼 그대로 옮겨 적을 것) */
  isProminent?: boolean;
};

/** 입금 정보 한 줄: 이름 · 값 · 복사 버튼. 복사가 막히면 값을 선택해 두고 길게 눌러 복사하라고 알린다 */
export function CopyRow({ term, value, copier, isProminent = false }: CopyRowProps) {
  const valueRef = useRef<HTMLSpanElement>(null);
  return (
    <div className="flex items-start justify-between gap-3 py-2">
      <dt className="pt-3 text-small text-ink-sub">{term}</dt>
      <dd className="m-0 flex flex-col items-end gap-1">
        <span className="flex items-center gap-2">
          <span
            ref={valueRef}
            className={isProminent ? 'text-body font-bold tabular-nums' : 'text-body font-semibold'}
          >
            {value}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label={`${term} 복사`}
            onClick={() => void copier.copy(value, valueRef.current)}
          >
            {copier.status === 'copied' ? <Check aria-hidden /> : <Copy aria-hidden />}
            <span aria-hidden>{copier.status === 'copied' ? '복사됨' : '복사'}</span>
          </Button>
        </span>
        <span aria-live="polite" className="text-caption text-ink-sub empty:hidden">
          {copier.status === 'copied' && '복사했어요'}
          {copier.status === 'blocked' && '글자를 길게 눌러 복사해 주세요'}
        </span>
      </dd>
    </div>
  );
}
