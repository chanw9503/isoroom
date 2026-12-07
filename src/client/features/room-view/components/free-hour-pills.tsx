import { Button } from '@client/shared/ui/button';
import { hourLabel } from '@client/shared/lib/kst-format';

export type FreeHourPillsProps = {
  /** 그룹 이름 (예: `12월 7일 (월) 비어 있는 시간`) */
  label: string;
  hours: readonly number[];
  onSelect: (hour: number) => void;
};

/** 고른 시간부터 그날 비어 있는 시간 알약. 누르면 그 시간으로 시간 고르기 */
export function FreeHourPills({ label, hours, onSelect }: FreeHourPillsProps) {
  if (hours.length === 0) {
    return (
      <p className="text-sub text-ink-sub">이날은 남은 빈 시간이 없어요. 다른 날을 골라 주세요.</p>
    );
  }
  return (
    <fieldset
      aria-label={label}
      className="-mx-5 flex min-w-0 gap-2 overflow-x-auto border-0 px-5 pb-1"
    >
      {hours.map((hour) => (
        <Button key={hour} variant="outline" size="pill" onClick={() => onSelect(hour)}>
          {hourLabel(hour)}
        </Button>
      ))}
    </fieldset>
  );
}
