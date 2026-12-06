import type { RoomSummary } from '@shared/schemas/room';
import type { KstDate } from '@shared/time/kst';

/**
 * 층 지도에 필요한 방 한 줄. 위치(`layout3d`, 미터)는 M1이 방 목록 API에 넣는다 (이슈 #35).
 * 그 전까지는 이 기능 안에서 같은 모양으로 정의하고, 실제 API로 바꿀 때 공용 스키마로 옮긴다.
 */
export type FloorRoom = RoomSummary & {
  layout3d: { x: number; z: number; width: number; depth: number };
};

/** 서버가 주는 시간칸 상태 (GET /api/availability 모양) */
export type HourState = 'free' | 'pending' | 'booked';

/** 하루 빈 시간표: 방 × 시간 */
export type FloorDay = {
  date: KstDate;
  rooms: { roomId: string; hours: { hour: number; state: HourState }[] }[];
};

/** 지도에 보이는 방 상태. 아트홀처럼 문의로 받는 방은 `inquiry` */
export type RoomStatus = 'free' | 'held' | 'booked' | 'inquiry';

/** 손님이 고른 날짜와 시작 시간 (주소에 남는다) */
export type When = { date: KstDate; hour: number };

/** 층 지도 한 번 그리는 데 필요한 것: 방 목록(위치 포함)과 그날 빈 시간표 */
export type FloorView = { rooms: FloorRoom[]; day: FloorDay };
