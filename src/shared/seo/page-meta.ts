/**
 * 주소마다 검색 결과·링크 미리보기에 보일 제목과 설명 (ADR 41).
 * 서버(Worker)가 HTML에 끼워 넣는다. 화면 이름(floor-view의 STUDIO_NAME)과 같은 값이다.
 */
export const SITE_NAME = '리앙 스튜디오';

export type PageMeta = {
  title: string;
  description: string;
  /** false면 검색에서 뺀다 (noindex) */
  indexable: boolean;
};

const DEFAULT_DESCRIPTION =
  '피아노·관현악 연습실과 작은 아트홀. 방마다 사진을 보고 빈 시간을 골라 바로 예약하세요.';

const FIXED_PAGES: Record<string, PageMeta> = {
  '/': {
    title: `${SITE_NAME} · 피아노·관현악 연습실과 작은 아트홀`,
    description: DEFAULT_DESCRIPTION,
    indexable: true,
  },
  '/rooms': {
    title: `연습실 예약 · ${SITE_NAME}`,
    description: '방마다 사진과 요금을 보고, 원하는 날짜에 비어 있는 시간을 골라 예약하세요.',
    indexable: true,
  },
  '/policy/refund': {
    title: `환불 규정 · ${SITE_NAME}`,
    description: `${SITE_NAME} 예약 취소와 환불 기준을 안내합니다.`,
    indexable: true,
  },
  '/policy/terms': {
    title: `이용약관 · ${SITE_NAME}`,
    description: `${SITE_NAME} 예약 서비스 이용약관입니다.`,
    indexable: true,
  },
  '/policy/privacy': {
    title: `개인정보 처리방침 · ${SITE_NAME}`,
    description: `${SITE_NAME}가 예약에 쓰는 개인정보와 보관 기간을 안내합니다.`,
    indexable: true,
  },
};

/** 검색 결과에 올리는 고정 주소 (사이트맵이 쓴다) */
export const INDEXABLE_PATHS = Object.keys(FIXED_PAGES);

const NOT_INDEXED: PageMeta = {
  title: SITE_NAME,
  description: DEFAULT_DESCRIPTION,
  indexable: false,
};

/** 방 상세(`/rooms/<id>`)만 검색에 올린다. 시간 고르기·예약자 정보·문의는 예약 단계라 뺀다 */
const ROOM_PAGE = /^\/rooms\/[^/]+$/;

/**
 * @param roomName 방 상세 주소일 때 장부에서 찾은 방 이름. 없으면(없는 방·쉬는 방) 검색에서 뺀다
 */
export function pageMetaFor(pathname: string, { roomName }: { roomName?: string } = {}): PageMeta {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  const fixed = FIXED_PAGES[path];
  if (fixed) return fixed;
  if (ROOM_PAGE.test(path) && roomName) {
    return {
      title: `${roomName} · ${SITE_NAME}`,
      description: `${SITE_NAME} ${roomName}의 사진과 요금을 보고, 비어 있는 시간을 골라 바로 예약하세요.`,
      indexable: true,
    };
  }
  return NOT_INDEXED;
}

/** 방 상세 주소면 방 id, 아니면 undefined (주소가 깨져 읽을 수 없어도 undefined) */
export function roomIdOf(pathname: string): string | undefined {
  const encoded = /^\/rooms\/([^/]+)\/?$/.exec(pathname)?.[1];
  if (!encoded) return undefined;
  try {
    return decodeURIComponent(encoded);
  } catch {
    return undefined;
  }
}
