import { Images, LayoutGrid } from 'lucide-react';

import { cn } from '@client/shared/lib/cn';

import type { FloorViewMode } from '../types';

const OPTIONS = [
  { mode: 'photo', label: '사진', Icon: Images },
  { mode: 'map', label: '배치', Icon: LayoutGrid },
] as const;

export type ViewSwitchProps = {
  view: FloorViewMode;
  onChange: (view: FloorViewMode) => void;
};

/** 사진 목록 / 배치(층 지도) 바꾸기. 밑줄 탭 모양 (ADR 39) */
export function ViewSwitch({ view, onChange }: ViewSwitchProps) {
  return (
    <fieldset className="m-0 flex items-center gap-4 border-0 p-0">
      <legend className="sr-only">보기 방식</legend>
      {OPTIONS.map(({ mode, label, Icon }) => {
        const isOn = view === mode;
        return (
          <button
            key={mode}
            type="button"
            aria-pressed={isOn}
            onClick={() => onChange(mode)}
            className={cn(
              'inline-flex h-touch-min items-center gap-1.5 border-b-2 px-0.5 text-small focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
              isOn
                ? 'border-ink font-bold text-ink'
                : 'border-transparent font-medium text-ink-sub hover:text-ink',
            )}
          >
            <Icon aria-hidden className="size-4" />
            {label}
          </button>
        );
      })}
    </fieldset>
  );
}
