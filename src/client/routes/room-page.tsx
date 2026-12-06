import { getRouteApi, Link } from '@tanstack/react-router';

const roomRoute = getRouteApi('/rooms/$roomId');

/** 방 보기 자리. M2 다음 작업에서 확정 시안(방 보기 → 시간 고르기)으로 채운다. */
export function RoomPage() {
  const search = roomRoute.useSearch();
  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 p-6">
      <h1 className="text-page-title font-bold">방 보기는 준비 중이에요</h1>
      <Link to="/" search={search} className="text-sub text-ink-sub underline underline-offset-4">
        층 지도로 돌아가기
      </Link>
    </main>
  );
}
