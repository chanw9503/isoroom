import { Radio } from '@base-ui/react/radio';
import { RadioGroup } from '@base-ui/react/radio-group';
import { useId, type ReactNode } from 'react';

import { cn } from '@client/shared/lib/cn';

export type ChoiceChip<T extends string> = { value: T; label: ReactNode };

export type ChoiceChipsProps<T extends string> = {
  /** 묶음 제목. 화면에 보이고 읽기 프로그램도 이 이름으로 읽는다 */
  label: string;
  options: readonly ChoiceChip<T>[];
  value: T;
  onChange: (value: T) => void;
  /** 이미 고른 알약을 다시 눌렀을 때 (예: 고른 날짜의 달력을 다시 열기) */
  onReselect?: (value: T) => void;
  /** 제목을 화면에서 숨기고 읽기 프로그램에만 들려준다 (아트홀 문의 거르기처럼 뜻이 뻔할 때) */
  isLabelHidden?: boolean;
};

/**
 * 하나만 고르는 알약 묶음 (빠른 입력의 날짜·방·출처). 라디오 묶음이라 화살표 키로 옮겨 다닌다.
 * 알약은 44px이고 줄이 넘치면 다음 줄로 내린다 (화면 밖으로 숨기지 않음).
 */
export function ChoiceChips<T extends string>({
  label,
  options,
  value,
  onChange,
  onReselect,
  isLabelHidden = false,
}: ChoiceChipsProps<T>) {
  const labelId = useId();
  return (
    <div>
      <div
        id={labelId}
        className={isLabelHidden ? 'sr-only' : 'mb-1.5 text-caption text-ink-muted'}
      >
        {label}
      </div>
      <RadioGroup
        aria-labelledby={labelId}
        value={value}
        onValueChange={(next) => onChange(next as T)}
        className="flex flex-wrap gap-1.5"
      >
        {options.map((option) => (
          <Radio.Root
            key={option.value}
            value={option.value}
            onClick={() => {
              if (option.value === value) onReselect?.(option.value);
            }}
            className={cn(
              'inline-flex h-touch-min items-center gap-1.5 rounded-full border border-control-border bg-card px-3.5 text-sub font-semibold whitespace-nowrap text-ink',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
              'data-[checked]:border-ink data-[checked]:bg-ink data-[checked]:text-on-ink',
            )}
          >
            {option.label}
          </Radio.Root>
        ))}
      </RadioGroup>
    </div>
  );
}
