import { Plus } from 'lucide-react';

export type AddBookingFabProps = {
  /** 누르면 빠른 입력 창을 연다 (화면은 옮기지 않는다) */
  onClick: () => void;
};

/**
 * 폰 화면 오른쪽 아래의 둥근 "예약 넣기" 버튼. 아래 메뉴 바로 위에 떠 있다.
 * 예약은 메뉴(화면 이동)가 아니라 만드는 일이라 메뉴에 두지 않는다.
 */
export function AddBookingFab({ onClick }: AddBookingFabProps) {
  return (
    <button
      type="button"
      aria-label="예약 넣기"
      onClick={onClick}
      className="fixed right-4 bottom-[calc(74px+16px+env(safe-area-inset-bottom))] z-(--z-bar) flex size-14 items-center justify-center rounded-full bg-ink text-on-ink shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
    >
      <Plus aria-hidden className="size-6" strokeWidth={2.5} />
    </button>
  );
}
