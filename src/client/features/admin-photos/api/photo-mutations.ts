import { useMutation, useQueryClient } from '@tanstack/react-query';

import { PHOTO_WIDTHS } from '@shared/constants/room-photos';
import type { AdminRoomPhoto } from '@shared/schemas/room-photo';

import { api, parseResponse } from '@client/api/api-client';

import type { PhotoSet } from '../utils/photo-encode';
import { photoQueries } from './photo-queries';

/** 서버가 본문을 parseInput으로 직접 검사해 hc에 본문 타입이 없다. 본문을 init으로 보낸다 */
function jsonInit(body: unknown) {
  return { init: { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } } };
}

/** 사진을 바꾼 뒤 방 목록(장수·대표)과 그 방 사진을 다시 받는다 */
function useInvalidatePhotos() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: photoQueries.all() });
}

/** 새 순서 (앞이 대표) */
export function useReorderPhotos(roomId: string) {
  const invalidate = useInvalidatePhotos();
  return useMutation({
    mutationFn: (photoIds: string[]) =>
      parseResponse<{ photos: AdminRoomPhoto[] }>(
        api.api.admin.rooms[':roomId'].photos.order.$put(
          { param: { roomId } },
          jsonInit({ photoIds }),
        ),
      ),
    onSuccess: invalidate,
  });
}

export function useUpdateCaption(roomId: string) {
  const invalidate = useInvalidatePhotos();
  return useMutation({
    mutationFn: ({ photoId, caption }: { photoId: string; caption: string | null }) =>
      parseResponse<AdminRoomPhoto>(
        api.api.admin.rooms[':roomId'].photos[':photoId'].$patch(
          { param: { roomId, photoId } },
          jsonInit({ caption }),
        ),
      ),
    onSuccess: invalidate,
  });
}

export function useDeletePhoto(roomId: string) {
  const invalidate = useInvalidatePhotos();
  return useMutation({
    mutationFn: (photoId: string) =>
      parseResponse<void>(
        api.api.admin.rooms[':roomId'].photos[':photoId'].$delete({ param: { roomId, photoId } }),
      ),
    onSuccess: invalidate,
  });
}

export type UploadInput = {
  /** 올리기 창을 열 때 만든 사진 id. 다시 시도해도 같은 id라 두 번 올라가지 않는다 */
  id: string;
  caption: string;
  files: PhotoSet;
};

/** 사진 한 장(세 벌) 올리기. 칸 이름은 w640·w1280·w1920 */
export function useUploadPhoto(roomId: string) {
  const invalidate = useInvalidatePhotos();
  return useMutation({
    meta: { handledCodes: ['PHOTO_LIMIT', 'VALIDATION', 'NETWORK', 'INTERNAL'] },
    mutationFn: ({ id, caption, files }: UploadInput) => {
      const form = new FormData();
      form.set('id', id);
      if (caption.trim() !== '') form.set('caption', caption.trim());
      for (const width of PHOTO_WIDTHS) {
        const blob = files[width];
        const ext = blob.type === 'image/jpeg' ? 'jpg' : 'webp';
        form.set(`w${width}`, blob, `${id}-${width}.${ext}`);
      }
      return parseResponse<AdminRoomPhoto>(
        fetch(`/api/admin/rooms/${encodeURIComponent(roomId)}/photos`, {
          method: 'POST',
          body: form,
        }),
      );
    },
    onSuccess: invalidate,
  });
}
