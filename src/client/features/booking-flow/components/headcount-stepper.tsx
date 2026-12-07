import { Minus, Plus } from 'lucide-react';

import { Button } from '@client/components/ui/button';

export type HeadcountStepperProps = {
  value: number;
  max: number;
  onChange: (value: number) => void;
};

/** 인원: 1명부터 방 정원까지 (시안 S1) */
export function HeadcountStepper({ value, max, onChange }: HeadcountStepperProps) {
  return (
    <div className="flex items-center justify-between border-b border-rule py-3">
      <div>
        <span id="headcount-label" className="text-sub font-medium text-ink-sub">
          인원
        </span>
        <p className="text-caption text-ink-muted">최대 {max}명</p>
      </div>
      <fieldset
        aria-labelledby="headcount-label"
        className="m-0 flex min-w-0 items-center gap-1 border-0 p-0"
      >
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label="한 명 줄이기"
          disabled={value <= 1}
          onClick={() => onChange(value - 1)}
        >
          <Minus aria-hidden />
        </Button>
        <output aria-live="polite" className="w-12 text-center text-field font-semibold">
          {value}명
        </output>
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label="한 명 늘리기"
          disabled={value >= max}
          onClick={() => onChange(value + 1)}
        >
          <Plus aria-hidden />
        </Button>
      </fieldset>
    </div>
  );
}
