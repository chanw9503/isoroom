import { Link } from '@tanstack/react-router';

import { buttonVariants } from '@client/shared/ui/button';

/** 없는 방 주소 */
export function RoomNotFound() {
  return (
    <main className="mx-auto flex max-w-md flex-col gap-3 px-5 py-16 text-center">
      <h1 className="text-page-title font-bold">찾는 방이 없어요</h1>
      <p className="text-sub text-ink-sub">주소가 바뀌었거나 지금은 예약을 받지 않는 방이에요.</p>
      <Link to="/rooms" className={buttonVariants({ className: 'mt-4 self-center' })}>
        층 지도로 가기
      </Link>
    </main>
  );
}
