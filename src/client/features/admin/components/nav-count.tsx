import { cn } from '@client/lib/cn';

/** 메뉴 옆 건수 동그라미. 0이거나 없으면 그리지 않는다. 읽기 프로그램은 각 화면 제목 옆 건수로 듣는다 */
export function NavCount({ count, className }: { count: number | undefined; className?: string }) {
  if (!count) return null;
  return (
    <span
      aria-hidden
      className={cn(
        'inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-status-held-ink px-1.5 text-caption leading-none font-bold text-on-ink',
        className,
      )}
    >
      {count > 99 ? '99+' : count}
    </span>
  );
}
