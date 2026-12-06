import { useEffect, useRef, type CSSProperties, type RefObject } from 'react';
import { Clock3, Plus } from 'lucide-react';

import { cn } from '@client/lib/cn';
import { hourLabel } from '@client/lib/kst-format';
import type { HourCell } from '@client/lib/room-day';

import type { HourRange } from '../types';

export type HourGridProps = {
  cells: readonly HourCell[];
  range: HourRange | null;
  /** 이전 날짜 칸을 보여주는 중: 누를 수 없음 */
  isStale: boolean;
  onTap: (hour: number) => void;
};

type Block =
  | { kind: 'free' | 'pending' | 'past'; from: number; to: number }
  | { kind: 'booked' | 'selected'; from: number; to: number };

/** 이어지는 같은 상태 칸(예약됨, 고른 시간)은 한 덩어리로 그린다 */
function toBlocks(cells: readonly HourCell[], range: HourRange | null): Block[] {
  const blocks: Block[] = [];
  for (const { hour, state } of cells) {
    const kind = range && hour >= range.from && hour < range.to ? 'selected' : state;
    const last = blocks.at(-1);
    const isMergeable = kind === 'booked' || kind === 'selected';
    if (last && isMergeable && last.kind === kind && last.to === hour) last.to = hour + 1;
    else blocks.push({ kind, from: hour, to: hour + 1 });
  }
  return blocks;
}

/** 하루 시간표 (시안 2-2). 빈 칸은 "예약 가능 +", 찬 칸은 글자로 상태를 알린다. */
export function HourGrid({ cells, range, isStale, onTap }: HourGridProps) {
  const first = cells[0]?.hour ?? 0;
  const rowOf = (hour: number) => hour - first + 1;
  const blocks = toBlocks(cells, range);
  const selectedRef = useRef<HTMLButtonElement>(null);

  // 처음 열 때 고른 시간이 화면 밖이면 보이게 한다 (폰에서 저녁 시간을 고르고 들어온 경우)
  useEffect(() => {
    selectedRef.current?.scrollIntoView?.({ block: 'center' });
  }, []);

  return (
    <fieldset
      aria-label="시간칸"
      aria-busy={isStale}
      className="m-0 grid min-w-0 grid-cols-[52px_1fr] [grid-template-rows:repeat(var(--rows),var(--spacing-time-row))] border-0 p-0"
      style={{ '--rows': cells.length } as CSSProperties}
    >
      {cells.map(({ hour }) => (
        <div
          key={hour}
          aria-hidden
          className="col-span-2 col-start-1 flex border-t border-rule"
          style={{ gridRow: rowOf(hour) }}
        >
          <span className="-mt-2 w-13 bg-paper text-caption text-ink-muted">{hourLabel(hour)}</span>
        </div>
      ))}
      {blocks.map((block) => (
        <div
          key={`${block.kind}-${block.from}`}
          className="col-start-2 py-0.75"
          style={{ gridRow: `${rowOf(block.from)} / ${rowOf(block.to)}` }}
        >
          <BlockCell block={block} isStale={isStale} onTap={onTap} selectedRef={selectedRef} />
        </div>
      ))}
    </fieldset>
  );
}

const cellBase =
  'flex h-full w-full items-center justify-between rounded-md px-3.5 text-small transition-transform duration-(--duration-press) motion-reduce:transition-none';

function BlockCell({
  block,
  isStale,
  onTap,
  selectedRef,
}: {
  block: Block;
  isStale: boolean;
  onTap: (hour: number) => void;
  selectedRef: RefObject<HTMLButtonElement | null>;
}) {
  const hours = block.to - block.from;
  switch (block.kind) {
    case 'free':
      return (
        <button
          type="button"
          disabled={isStale}
          aria-label={`${hourLabel(block.from)} 예약 가능`}
          onClick={() => onTap(block.from)}
          className={cn(
            cellBase,
            'border border-control-border bg-card font-medium active:scale-[0.98] disabled:opacity-50',
          )}
        >
          예약 가능
          <Plus aria-hidden className="size-4" />
        </button>
      );
    case 'selected':
      return (
        <button
          ref={selectedRef}
          type="button"
          disabled={isStale}
          aria-label={`고른 시간 ${hourLabel(block.from)}~${hourLabel(block.to)}, 누르면 다시 고르기`}
          onClick={() => onTap(block.from)}
          className={cn(cellBase, 'items-start bg-ink pt-2.5 text-on-ink')}
        >
          <span className="text-body font-semibold">
            {hourLabel(block.from)} – {hourLabel(block.to)}
          </span>
          <span className="text-small text-on-ink/70">{hours}시간</span>
        </button>
      );
    case 'pending':
      return (
        <div className={cn(cellBase, 'bg-status-held-bg font-medium text-status-held-ink')}>
          <span className="flex items-center gap-1.5">
            <Clock3 aria-hidden className="size-3.5" />
            예약 중
          </span>
          <span className="text-caption font-normal">입금 확인 전</span>
        </div>
      );
    case 'booked':
      return <div className={cn(cellBase, 'bg-status-busy-bg text-status-busy-ink')}>예약됨</div>;
    case 'past':
      return <div className={cn(cellBase, 'text-ink-muted')}>마감</div>;
  }
}
