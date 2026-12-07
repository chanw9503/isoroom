import { Button } from '@client/shared/ui/button';
import { hourLabel } from '@client/shared/lib/kst-format';

export type FreeHourPillsProps = {
  /** 그룹 이름 (예: `12월 7일 (월) 비어 있는 시간`) */
  label: string;
  hours: readonly number[];
  onSelect: (hour: number) => void;
};

/** 고른 시간부터 그날 비어 있는 시간 알약. 한 줄에 4개씩 접어 보여 준다 (옆으로 밀지 않음). 누르면 그 시간으로 시간 고르기 */
export function FreeHourPills({ label, hours, onSelect }: FreeHourPillsProps) {
  if (hours.length === 0) {
    return (
      <p className="text-sub text-ink-sub">이날은 남은 빈 시간이 없어요. 다른 날을 골라 주세요.</p>
    );
  }
  return (
    <fieldset aria-label={label} className="m-0 grid min-w-0 grid-cols-4 gap-2 border-0 p-0">
      {hours.map((hour) => (
        <Button
          key={hour}
          variant="outline"
          size="pill"
          className="px-0 tabular-nums"
          onClick={() => onSelect(hour)}
        >
          {hourLabel(hour)}
        </Button>
      ))}
    </fieldset>
  );
}
