import { ChevronDown, ChevronRight } from 'lucide-react';
import type { ReactNode, Ref } from 'react';

export type QuickFieldRowProps = {
  /** 왼쪽 이름표 (날짜, 시간, 방, 받은 곳) */
  label: string;
  /** 지금 고른 값 */
  value: ReactNode;
  isOpen: boolean;
  /** 펼쳐지는 칸의 id */
  controls: string;
  onToggle: () => void;
  /** 고른 뒤 초점을 이 줄로 돌려받을 때 */
  ref?: Ref<HTMLButtonElement>;
};

/**
 * 예약 넣기 창의 "이름표 + 값" 줄. 누르면 바로 아래에 고르는 칸이 펼쳐진다 (iOS 새 일정처럼).
 * 읽기 프로그램은 "날짜 12월 9일 (수)"처럼 이름표와 값을 함께 읽는다.
 */
export function QuickFieldRow({
  label,
  value,
  isOpen,
  controls,
  onToggle,
  ref,
}: QuickFieldRowProps) {
  const Arrow = isOpen ? ChevronDown : ChevronRight;
  return (
    <button
      ref={ref}
      type="button"
      aria-expanded={isOpen}
      aria-controls={isOpen ? controls : undefined}
      onClick={onToggle}
      className="flex min-h-14 w-full items-center gap-3 border-b border-rule px-4 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink"
    >
      <span className="w-16 shrink-0 text-sub text-ink-muted">{label}</span>{' '}
      <span className="min-w-0 flex-1 truncate text-body font-semibold text-ink">{value}</span>
      <Arrow aria-hidden className="size-4.5 shrink-0 text-ink-muted" />
    </button>
  );
}
