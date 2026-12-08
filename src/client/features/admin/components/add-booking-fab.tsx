import { Plus } from 'lucide-react';
import type { MouseEvent } from 'react';

export type AddBookingFabProps = {
  /** 누르면 빠른 입력 창을 연다 (화면은 옮기지 않는다). 닫은 뒤 초점을 돌려받게 이 버튼을 넘긴다 */
  onClick: (event: MouseEvent<HTMLButtonElement>) => void;
};

/**
 * 폰 화면 오른쪽 아래의 둥근 "예약 넣기" 버튼. 아래 메뉴 바로 위에 떠 있다.
 * 예약 넣기는 메뉴(화면 이동)가 아니라 만드는 일이라 메뉴에 두지 않는다.
 * 키보드로는 예약판보다 먼저 닿도록 화면 위쪽(머리줄 다음)에 둔다. 보이는 자리는 `fixed`라 그대로다.
 */
export function AddBookingFab({ onClick }: AddBookingFabProps) {
  return (
    <button
      type="button"
      aria-label="예약 넣기"
      onClick={onClick}
      className="fixed right-4 bottom-[calc(var(--spacing-admin-tab)+16px+env(safe-area-inset-bottom))] z-(--z-bar) flex size-14 items-center justify-center rounded-full bg-ink text-on-ink shadow-lg transition-transform duration-(--duration-press) ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink active:scale-95 motion-reduce:transition-none motion-reduce:active:scale-100"
    >
      <Plus aria-hidden className="size-6" strokeWidth={2.5} />
    </button>
  );
}
