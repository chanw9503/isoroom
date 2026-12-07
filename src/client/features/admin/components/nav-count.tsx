import { cn } from '@client/shared/lib/cn';

/** 메뉴 옆 건수 동그라미. 0이거나 없으면 그리지 않는다. 읽기 프로그램에는 "3건"으로 들린다 */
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

/** 같은 건수를 읽기 프로그램에만 들려준다. 메뉴 이름 뒤에 둬야 "입금 대기 3건"으로 들린다 */
export function NavCountLabel({ count }: { count: number | undefined }) {
  if (!count) return null;
  return (
    <>
      {/* 메뉴 이름과 붙여 읽지 않게 띄어 둔다 ("입금 대기 3건") */}{' '}
      <span className="sr-only">{count}건</span>
    </>
  );
}
