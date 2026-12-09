import type { Availability, SlotState } from '@shared/schemas/availability';
import type { FloorDoor, FloorLayout, RoomSummary } from '@shared/schemas/room';
import type { KstDate } from '@shared/time/kst';

export type { FloorDoor, FloorLayout };

/** 층 지도에 그리는 방 한 줄 (자리 `layout3d` 포함) */
export type FloorRoom = RoomSummary;

/** 서버가 주는 시간칸 상태 */
export type HourState = SlotState;

/** 하루 빈 시간표: 방 × 시간 (GET /api/availability) */
export type FloorDay = Availability;

/** 지도에 보이는 방 상태. 아트홀처럼 문의로 받는 방은 `inquiry` */
export type RoomStatus = 'free' | 'held' | 'booked' | 'inquiry';

/** 손님이 고른 날짜와 시작 시간 (주소에 남는다) */
export type When = { date: KstDate; hour: number };

/** 층 지도 한 번 그리는 데 필요한 것: 방 목록, 층 배치, 그날 빈 시간표 */
export type FloorView = { rooms: FloorRoom[]; day: FloorDay; floor: FloorLayout };

/** 예약 목록 보기 방식: 사진 목록(처음) 또는 배치(층 지도). 주소에는 배치일 때만 `view=map` */
export type FloorViewMode = 'photo' | 'map';
