/**
 * 방 안 배치(scene3d)를 물건 하나하나의 자리로 펼친다. 화면(3D 만들기·설명 문장)과
 * 배치 스키마(방 밖 좌표 검사)가 같이 쓴다. 단위는 미터, 회전은 라디안.
 * 좌표: 방 왼쪽 뒤 모서리(카메라에서 가장 먼 모서리)가 (0, 0), x는 오른쪽, z는 앞쪽.
 */

/** 객석 의자 사이 간격 */
export const SEAT_SPACING = 0.56;
/** 객석 가운데 통로 (의자 간격에 더해지는 폭) */
export const SEAT_AISLE = 0.8;
/** 객석 줄 사이 거리 */
export const SEAT_ROW_SPACING = 0.95;
/** 반원에서 보면대가 의자보다 가운데에 가까운 거리 */
export const RING_STAND_INSET = 0.55;
/** 업라이트 피아노 의자가 피아노 앞쪽(+z)으로 떨어진 거리 */
export const UPRIGHT_BENCH_OFFSET = 0.29 + 0.8;
/** 그랜드 피아노 의자는 건반 쪽(-z) */
export const GRAND_BENCH_OFFSET = -0.82;
/** 반원은 앞뒤로 조금 납작하다 (방이 보통 가로로 길어서) */
const RING_SQUASH = 0.85;
/** 반원이 차지하는 각도 (앞쪽 반원의 양 끝을 조금 남김) */
const RING_START = 0.12;
const RING_SPAN = 0.76;

/** 한 자리에 놓이는 물건 종류 (줄임 seats·ring은 펼치면 이것들이 된다) */
export const SINGLE_ITEM_KINDS = [
  'upright',
  'grand',
  'stand',
  'chair',
  'seat',
  'stage',
  'rug',
  'plant',
  'lamp',
  'speaker',
  'cello',
] as const;
export type SingleItemKind = (typeof SINGLE_ITEM_KINDS)[number];

/** 배치 데이터의 물건 한 줄 (스키마가 검사한 모양) */
export type SceneItemInput =
  | { kind: 'upright'; x: number; z: number; rot?: number; bench?: boolean }
  | { kind: 'grand'; x: number; z: number; rot?: number; y?: number }
  | {
      kind: 'stand' | 'chair' | 'seat' | 'lamp' | 'speaker' | 'cello';
      x: number;
      z: number;
      rot?: number;
    }
  | { kind: 'plant'; x: number; z: number; scale?: number }
  | { kind: 'rug'; x: number; z: number; w: number; d: number; color: string }
  | { kind: 'stage'; x: number; z: number; w: number; d: number }
  | { kind: 'seats'; x: number; z: number; cols: number; rows: number }
  | { kind: 'ring'; x: number; z: number; count: number; radius: number };

/** 펼친 물건 하나. rotation은 라디안 */
export type PlacedItem = {
  kind: SingleItemKind;
  x: number;
  z: number;
  rotation: number;
  /** 바닥에서 띄운 높이 (무대 위 피아노) */
  y?: number;
  /** 러그·무대 크기 */
  w?: number;
  d?: number;
  color?: string;
  scale?: number;
  /** 업라이트 피아노 의자 */
  bench?: boolean;
};

const toRadians = (degrees = 0) => (degrees * Math.PI) / 180;

function expandSeats(x: number, z: number, cols: number, rows: number): PlacedItem[] {
  const placed: PlacedItem[] = [];
  const half = (cols - 1) / 2;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const aisle = col >= cols / 2 ? SEAT_AISLE / 2 : -SEAT_AISLE / 2;
      // 객석은 무대(뒤쪽)를 본다
      placed.push({
        kind: 'seat',
        x: x + (col - half) * SEAT_SPACING + aisle,
        z: z + row * SEAT_ROW_SPACING,
        rotation: Math.PI,
      });
    }
  }
  return placed;
}

function expandRing(x: number, z: number, count: number, radius: number): PlacedItem[] {
  const chairs: PlacedItem[] = [];
  const stands: PlacedItem[] = [];
  for (let i = 0; i < count; i++) {
    const angle = Math.PI * (RING_START + (RING_SPAN * i) / Math.max(1, count - 1));
    const [cos, sin] = [Math.cos(angle), Math.sin(angle) * RING_SQUASH];
    const chair = { x: x + cos * radius, z: z + sin * radius };
    // 의자는 가운데를 보고, 보면대는 의자를 본다
    const face = Math.atan2(x - chair.x, z - chair.z);
    chairs.push({ kind: 'chair', ...chair, rotation: face });
    const inner = radius - RING_STAND_INSET;
    stands.push({
      kind: 'stand',
      x: x + cos * inner,
      z: z + sin * inner,
      rotation: face + Math.PI,
    });
  }
  return [...chairs, ...stands];
}

/** 물건 한 줄을 펼친다 (seats·ring은 여러 개, 나머지는 하나) */
export function expandItem(item: SceneItemInput): PlacedItem[] {
  switch (item.kind) {
    case 'seats':
      return expandSeats(item.x, item.z, item.cols, item.rows);
    case 'ring':
      return expandRing(item.x, item.z, item.count, item.radius);
    case 'rug':
      return [
        { kind: 'rug', x: item.x, z: item.z, rotation: 0, w: item.w, d: item.d, color: item.color },
      ];
    case 'stage':
      return [{ kind: 'stage', x: item.x, z: item.z, rotation: 0, w: item.w, d: item.d }];
    case 'plant':
      return [{ kind: 'plant', x: item.x, z: item.z, rotation: 0, scale: item.scale ?? 1 }];
    case 'upright':
      return [
        {
          kind: 'upright',
          x: item.x,
          z: item.z,
          rotation: toRadians(item.rot),
          bench: item.bench ?? true,
        },
      ];
    case 'grand':
      return [
        { kind: 'grand', x: item.x, z: item.z, rotation: toRadians(item.rot), y: item.y ?? 0 },
      ];
    default:
      return [{ kind: item.kind, x: item.x, z: item.z, rotation: toRadians(item.rot) }];
  }
}

/** 배치 전체를 펼친다 */
export function expandItems(items: readonly SceneItemInput[]): PlacedItem[] {
  return items.flatMap(expandItem);
}
