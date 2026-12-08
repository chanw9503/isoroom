import { cn } from '@client/shared/lib/cn';

/** 사진 화면의 창: 폰은 아래에서 올라오고 PC는 가운데에 뜬다 (입금 확인 창과 같은 모양) */
export function sheetClass(isDesktop: boolean, className?: string) {
  return cn(
    'fixed z-(--z-sheet) flex flex-col gap-3 bg-card px-5 pt-6 pb-6 outline-none',
    isDesktop
      ? 'top-1/2 left-1/2 w-110 -translate-x-1/2 -translate-y-1/2 rounded-2xl px-7 pt-7 shadow-pop'
      : 'inset-x-0 bottom-0 max-h-[calc(100dvh-36px)] overflow-y-auto rounded-t-2xl pb-[calc(24px+env(safe-area-inset-bottom))] shadow-sheet',
    className,
  );
}

export const BACKDROP_CLASS = 'fixed inset-0 z-(--z-sheet) bg-ink/30';
