import type { KstDate } from '@shared/time/kst';

import type { FloorDay, FloorLayout, FloorRoom, FloorView, HourState } from '../types';

/**
 * 샘플 데이터. M1의 방 목록·빈 시간 API(이슈 #35)가 병합되면 이 파일을 지우고
 * `floor-view-queries.ts`의 queryFn만 실제 API로 바꾼다. 방 이름과 배치는 `seed/sample-studio.json`과 같다.
 */
const SAMPLE_ROOMS: FloorRoom[] = [
  {
    id: 'hall',
    name: '아트홀',
    kind: 'hall',
    bookingMode: 'inquiry',
    capacity: 40,
    hourlyRate: 50000,
    equipment: ['그랜드 피아노', '음향 콘솔', '보면대 20개', '의자 40개'],
    layout3d: { x: 0, z: 0, width: 10, depth: 12 },
  },
  {
    id: 'orchestra-a',
    name: '관현악 A',
    kind: 'practice',
    bookingMode: 'instant',
    capacity: 6,
    hourlyRate: 12000,
    equipment: ['업라이트 피아노', '보면대 6개'],
    layout3d: { x: 10, z: 0, width: 5, depth: 4 },
  },
  {
    id: 'orchestra-b',
    name: '관현악 B',
    kind: 'practice',
    bookingMode: 'instant',
    capacity: 6,
    hourlyRate: 12000,
    equipment: ['업라이트 피아노', '보면대 6개'],
    layout3d: { x: 15, z: 0, width: 5, depth: 4 },
  },
  {
    id: 'piano-1',
    name: '피아노 1',
    kind: 'practice',
    bookingMode: 'instant',
    capacity: 2,
    hourlyRate: 8000,
    equipment: ['업라이트 피아노'],
    layout3d: { x: 10, z: 4, width: 3, depth: 3 },
  },
  {
    id: 'piano-2',
    name: '피아노 2',
    kind: 'practice',
    bookingMode: 'instant',
    capacity: 2,
    hourlyRate: 8000,
    equipment: ['업라이트 피아노'],
    layout3d: { x: 13, z: 4, width: 3, depth: 3 },
  },
  {
    id: 'grand',
    name: '그랜드룸',
    kind: 'practice',
    bookingMode: 'instant',
    capacity: 4,
    hourlyRate: 15000,
    equipment: ['그랜드 피아노', '보면대 2개'],
    layout3d: { x: 16, z: 4, width: 4, depth: 4 },
  },
];

/**
 * 층 크기와 문. 시안과 같은 자리다. 샘플 배치에서 관현악 A·B는 복도에 닿지 않아 문이 옆 방 쪽으로 나 있다.
 * 실제 업체 배치(`floorLayout.doors`)가 들어오면 바뀐다.
 */
const SAMPLE_FLOOR: FloorLayout = {
  width: 20,
  depth: 12,
  doors: [
    { x: 10, z: 8.75, length: 0.9, axis: 'z', kind: 'room' },
    { x: 12.05, z: 4, length: 0.9, axis: 'x', kind: 'room' },
    { x: 17.05, z: 4, length: 0.9, axis: 'x', kind: 'room' },
    { x: 11.05, z: 7, length: 0.9, axis: 'x', kind: 'room' },
    { x: 14.05, z: 7, length: 0.9, axis: 'x', kind: 'room' },
    { x: 17.55, z: 8, length: 0.9, axis: 'x', kind: 'room' },
    { x: 20, z: 8.5, length: 3, axis: 'z', kind: 'entrance' },
  ],
};

/** 날짜·방·시간마다 늘 같은 상태가 나오는 가짜 시간표 (저녁일수록 많이 찬다) */
function sampleState(date: KstDate, roomId: string, hour: number): HourState {
  let hash = 0;
  for (const ch of `${date}|${roomId}|${hour}`) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  const busyChance = hour >= 18 ? 5 : 3;
  const roll = hash % 10;
  if (roll < busyChance - 1) return 'booked';
  if (roll < busyChance) return 'pending';
  return 'free';
}

export function fetchSampleFloorView(date: KstDate): Promise<FloorView> {
  const day: FloorDay = {
    date,
    rooms: SAMPLE_ROOMS.map((room) => ({
      roomId: room.id,
      hours: Array.from({ length: 12 }, (_, i) => ({
        hour: 10 + i,
        state: sampleState(date, room.id, 10 + i),
      })),
    })),
  };
  return Promise.resolve({ rooms: SAMPLE_ROOMS, day, floor: SAMPLE_FLOOR });
}
