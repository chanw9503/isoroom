import { Minus, Plus } from 'lucide-react';

import { buttonVariants } from '@client/shared/ui/button';
import type { HourRange } from '@client/shared/lib/hour-range';
import { hourLabel } from '@client/shared/lib/kst-format';

export type HourStepperProps = {
  edge: keyof HourRange;
  /** 묶음 이름 (시작·끝). 버튼 이름 앞에도 붙는다 */
  label: string;
  hour: number;
  canEarlier: boolean;
  canLater: boolean;
  onStep: (edge: keyof HourRange, delta: number) => void;
};

/**
 * 시작·끝 시각과 −/+. 눌러도 초점이 그 버튼에 남는다 (창을 다시 그리지 않는다).
 * 끝에 닿으면 버튼은 aria-disabled로 알린다 (disabled면 초점이 사라진다).
 */
export function HourStepper({ edge, label, hour, canEarlier, canLater, onStep }: HourStepperProps) {
  const step = buttonVariants({
    variant: 'outline',
    size: 'icon',
    className: 'size-touch-min aria-disabled:cursor-not-allowed aria-disabled:opacity-40 lg:size-9',
  });
  return (
    <fieldset className="m-0 flex items-center gap-1.5 border-0 p-0">
      <legend className="sr-only">{label}</legend>
      <button
        type="button"
        aria-label={`${label} 한 시간 당기기`}
        aria-disabled={!canEarlier || undefined}
        className={step}
        onClick={() => canEarlier && onStep(edge, -1)}
      >
        <Minus aria-hidden className="size-4" />
      </button>
      {/* 바뀐 시각은 아래 "N시간 · 금액" 한 줄만 읽어 준다 (두 번 읽지 않게) */}
      <span className="min-w-[3.2em] text-center text-body font-bold tabular-nums">
        {hourLabel(hour)}
      </span>
      <button
        type="button"
        aria-label={`${label} 한 시간 미루기`}
        aria-disabled={!canLater || undefined}
        className={step}
        onClick={() => canLater && onStep(edge, 1)}
      >
        <Plus aria-hidden className="size-4" />
      </button>
    </fieldset>
  );
}
