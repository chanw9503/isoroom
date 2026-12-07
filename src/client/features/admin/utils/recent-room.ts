import { deviceStorage } from '@client/lib/recent-bookings';

const KEY = 'isoroom.admin.recent-room';

/** 이 기기에서 빠른 입력에 마지막으로 쓴 방. 저장 공간이 막혀 있으면 null */
export function readRecentRoom(): string | null {
  return deviceStorage()?.getItem(KEY) ?? null;
}

export function saveRecentRoom(roomId: string): void {
  try {
    deviceStorage()?.setItem(KEY, roomId);
  } catch {
    // 저장 공간이 가득 찼거나 막혀 있으면 기억하지 않는다 (다음에 첫 방이 골라질 뿐)
  }
}
