import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from '@tanstack/react-router';
import { ChevronLeft } from 'lucide-react';
import { useState } from 'react';

import { MAX_PHOTOS_PER_ROOM } from '@shared/constants/room-photos';
import type { AdminRoomPhoto } from '@shared/schemas/room-photo';

import { useReorderPhotos } from '../features/admin-photos/api/photo-mutations';
import { photoQueries } from '../features/admin-photos/api/photo-queries';
import { CaptionDialog } from '../features/admin-photos/components/caption-dialog';
import { DeletePhotoDialog } from '../features/admin-photos/components/delete-photo-dialog';
import { PhotoGrid } from '../features/admin-photos/components/photo-grid';
import { PhotoRoomChips } from '../features/admin-photos/components/photo-room-chips';
import type { PhotoAction } from '../features/admin-photos/components/photo-tile';
import { PhotoUploadSheet } from '../features/admin-photos/components/photo-upload-sheet';
import { usePickedPhoto } from '../features/admin-photos/hooks/use-picked-photo';
import { movedOrder } from '../features/admin-photos/utils/photo-order';
import { useIsDesktop } from '../shared/hooks/use-is-desktop';
import { Button, buttonVariants } from '../shared/ui/button';

/**
 * 한 방의 사진 (시안 A2~A6, B1). 첫 장이 대표. ⋯ 메뉴로 순서·설명·지우기,
 * 점선 칸으로 올리기. 바꾼 내용은 서버 응답을 받은 뒤 다시 받아 그린다 (낙관적 업데이트 없음).
 */
export function AdminRoomPhotosPage() {
  const { roomId } = useParams({ from: '/admin/photos/$roomId' });
  const isDesktop = useIsDesktop();
  const rooms = useQuery(photoQueries.rooms());
  const list = useQuery(photoQueries.byRoom(roomId));
  const reorder = useReorderPhotos(roomId);
  const { picked, pick, clear } = usePickedPhoto();
  const [captionTarget, setCaptionTarget] = useState<AdminRoomPhoto | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminRoomPhoto | null>(null);

  const roomName = rooms.data?.rooms.find((r) => r.roomId === roomId)?.name ?? '';
  const photos = list.data?.photos ?? [];
  const nameOf = (index: number) => `${roomName} 사진 ${index + 1}`;

  function handleAction(action: PhotoAction, photo: AdminRoomPhoto) {
    if (action === 'caption') return setCaptionTarget(photo);
    if (action === 'delete') return setDeleteTarget(photo);
    reorder.mutate(
      movedOrder(
        photos.map((p) => p.id),
        photo.id,
        action,
      ),
    );
  }

  return (
    <main className="flex min-w-0 flex-1 flex-col pb-10 lg:px-8 lg:py-6">
      <header className="flex flex-col gap-3 px-5 pt-4 pb-4 lg:px-0 lg:pt-0">
        {isDesktop ? (
          <div>
            <h1 className="text-page-title font-bold">방 사진</h1>
            <p className="mt-0.5 text-small text-ink-muted">
              첫 장이 손님 화면의 대표 사진이에요. ⋯ 메뉴로 순서를 바꾸거나 설명을 고쳐요.
            </p>
          </div>
        ) : (
          <div className="flex items-center gap-1">
            <Link
              to="/admin/photos"
              aria-label="방 목록으로"
              className={buttonVariants({
                variant: 'ghost',
                size: 'icon',
                className: '-ml-3 text-ink',
              })}
            >
              <ChevronLeft aria-hidden className="size-6" />
            </Link>
            <h1 className="text-page-title font-bold">{roomName}</h1>
          </div>
        )}
        {isDesktop && rooms.data && <PhotoRoomChips rooms={rooms.data.rooms} />}
        {list.data && (
          <p className="text-small text-ink-muted">
            사진 {photos.length}장 · 최대 {MAX_PHOTOS_PER_ROOM}장 · 4:3 가로 사진이 잘 맞아요
          </p>
        )}
      </header>
      <div className="px-5 lg:px-0">
        {list.isPending && (
          <p className="py-10 text-center text-sub text-ink-muted">불러오는 중…</p>
        )}
        {list.isError && (
          <div role="alert" className="flex flex-col items-center gap-3 py-10 text-center">
            <p className="text-sub text-ink-sub">사진을 불러오지 못했어요.</p>
            <Button variant="outline" size="sm" onClick={() => void list.refetch()}>
              다시 시도
            </Button>
          </div>
        )}
        {list.data && (
          <PhotoGrid
            roomName={roomName}
            photos={photos}
            isBusy={reorder.isPending}
            onAction={handleAction}
            onPick={pick}
          />
        )}
      </div>
      <PhotoUploadSheet
        roomId={roomId}
        picked={picked}
        fallback={nameOf(photos.length)}
        onClose={clear}
      />
      <CaptionDialog
        roomId={roomId}
        target={
          captionTarget
            ? {
                photo: captionTarget,
                fallback: nameOf(photos.findIndex((p) => p.id === captionTarget.id)),
              }
            : null
        }
        onClose={() => setCaptionTarget(null)}
      />
      <DeletePhotoDialog
        roomId={roomId}
        photo={deleteTarget}
        isLast={photos.length === 1}
        onClose={() => setDeleteTarget(null)}
      />
    </main>
  );
}
