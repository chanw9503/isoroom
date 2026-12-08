import { useQuery } from '@tanstack/react-query';
import { Navigate } from '@tanstack/react-router';

import { photoQueries } from '../features/admin-photos/api/photo-queries';
import { PhotoRoomList } from '../features/admin-photos/components/photo-room-list';
import { useIsDesktop } from '../shared/hooks/use-is-desktop';
import { Button } from '../shared/ui/button';

/**
 * 사진 메뉴 첫 화면. 폰은 방 목록, PC는 첫 방의 사진 화면으로 바로 간다 (위에 방 이름 버튼 줄이 있어서).
 */
export function AdminPhotosPage() {
  const isDesktop = useIsDesktop();
  const rooms = useQuery(photoQueries.rooms());
  const firstRoomId = rooms.data?.rooms[0]?.roomId;

  if (isDesktop && firstRoomId) {
    return <Navigate to="/admin/photos/$roomId" params={{ roomId: firstRoomId }} replace />;
  }

  return (
    <main className="flex min-w-0 flex-1 flex-col pb-10 lg:px-8 lg:py-6">
      <header className="px-5 pt-8 pb-3 lg:px-0 lg:pt-0">
        <h1 className="text-page-title font-bold">방 사진</h1>
        <p className="mt-0.5 text-small text-ink-muted">
          첫 장이 손님 화면의 대표 사진이에요. 방을 골라 사진을 올리거나 바꿔요.
        </p>
      </header>
      {rooms.isPending && (
        <p className="px-5 py-10 text-center text-sub text-ink-muted">불러오는 중…</p>
      )}
      {rooms.isError && (
        <div role="alert" className="flex flex-col items-center gap-3 px-5 py-10 text-center">
          <p className="text-sub text-ink-sub">방 목록을 불러오지 못했어요.</p>
          <Button variant="outline" size="sm" onClick={() => void rooms.refetch()}>
            다시 시도
          </Button>
        </div>
      )}
      {rooms.data?.rooms.length === 0 && (
        <p className="px-5 py-10 text-center text-sub text-ink-sub lg:px-0">
          아직 방이 없어요.
          <span className="block text-small text-ink-muted">방을 만들면 여기서 사진을 올려요.</span>
        </p>
      )}
      {rooms.data && rooms.data.rooms.length > 0 && <PhotoRoomList rooms={rooms.data.rooms} />}
    </main>
  );
}
