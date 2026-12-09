import type { QueryClient } from '@tanstack/react-query';
import {
  createRootRouteWithContext,
  createRoute,
  createRouter,
  lazyRouteComponent,
  redirect,
  type RouterHistory,
} from '@tanstack/react-router';

import { meQueries } from '@client/api/queries/me-queries';
import { roomQueries } from '@client/api/queries/room-queries';
import { INQUIRY_STATUSES, type InquiryStatus } from '@shared/constants/booking-status';

import { LandingPage } from './routes/landing-page';
import { NotFoundPage } from './routes/not-found-page';
import { RootLayout } from './routes/root-layout';
import { RouteErrorState } from './routes/route-error-state';
import { preloadScene } from './three/preload-scene';

// 라우트는 코드로 정의한다 (파일 이름에 $roomId 같은 기호를 쓰지 않으려고).

type RouterContext = { queryClient: QueryClient };

const rootRoute = createRootRouteWithContext<RouterContext>()({
  component: RootLayout,
  notFoundComponent: NotFoundPage,
  errorComponent: RouteErrorState,
});

/** 고른 날짜·시간 (`?date=2026-12-06&hour=19`). 고를 수 있는 값인지는 화면이 지금 시각으로 다시 본다. */
type WhenSearch = { date?: string; hour?: number };

function validateWhenSearch(search: Record<string, unknown>): WhenSearch {
  return {
    date: typeof search.date === 'string' ? search.date : undefined,
    hour: typeof search.hour === 'number' ? search.hour : undefined,
  };
}

/** 예약 목록: 날짜·시간 + 폰 층 지도에서 고른 방 (`&room=a`) */
type HomeSearch = WhenSearch & { room?: string; view?: 'map' };

function validateHomeSearch(search: Record<string, unknown>): HomeSearch {
  return {
    ...validateWhenSearch(search),
    room: typeof search.room === 'string' ? search.room : undefined,
    // 처음 보기는 사진 목록이라 배치일 때만 주소에 남긴다 (ADR 39)
    view: search.view === 'map' ? 'map' : undefined,
  };
}

/** 첫 화면: 홍보용 랜딩 (ADR 35, 40). 인스타그램 링크로 처음 온 손님이 받는 페이지라 첫 묶음에 넣는다 */
const landingRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  // 예약 목록이 `/`였을 때 공유된 링크(`/?date=…`)는 같은 조건으로 예약 목록에 보낸다
  beforeLoad: ({ location }) => {
    const legacy = validateHomeSearch(location.search);
    if (Object.values(legacy).some((value) => value !== undefined)) {
      throw redirect({ to: '/rooms', search: legacy, replace: true });
    }
  },
  // 방 목록은 날짜와 상관없어 먼저 받는다 (빈 시간은 화면이 날짜를 정한 뒤)
  loader: ({ context }) => {
    void context.queryClient.prefetchQuery(roomQueries.list());
  },
  component: LandingPage,
});

/** 예전 랜딩 주소 */
const oldLandingRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/landing',
  beforeLoad: () => {
    throw redirect({ to: '/', replace: true });
  },
});

/** 예약 목록: 사진 목록과 배치(층 지도) 두 보기 (ADR 39). 랜딩과 따로 받는다 */
const homeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/rooms',
  validateSearch: validateHomeSearch,
  component: lazyRouteComponent(() => import('./routes/home-page'), 'HomePage'),
});

const roomRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/rooms/$roomId',
  validateSearch: validateWhenSearch,
  // 방 보기부터는 첫 화면(층 지도)과 따로 받는다 (첫 화면 JS 크기). 3D 코드도 같이 받기 시작한다
  loader: preloadScene,
  component: lazyRouteComponent(() => import('./routes/room-page'), 'RoomPage'),
});

/** 고른 시간 범위 (`?date=2026-12-07&from=19&to=21`). to가 없으면 1시간. 고를 수 있는 값인지는 화면이 다시 본다. */
type RangeSearch = { date?: string; from?: number; to?: number };

function validateRangeSearch(search: Record<string, unknown>): RangeSearch {
  const hourOf = (value: unknown) => {
    const hour = Number(value);
    return value !== undefined && value !== '' && Number.isInteger(hour) ? hour : undefined;
  };
  return {
    date: typeof search.date === 'string' ? search.date : undefined,
    from: hourOf(search.from),
    to: hourOf(search.to),
  };
}

const roomTimeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/rooms/$roomId/time',
  validateSearch: validateRangeSearch,
  loader: preloadScene,
  component: lazyRouteComponent(() => import('./routes/room-time-page'), 'RoomTimePage'),
});

/** 예약·문의 자리는 로그인 여부(/api/me)를 페이지 코드와 같이 받기 시작한다 (ADR 38) */
function preloadSceneAndMe({ context }: { context: RouterContext }) {
  void context.queryClient.prefetchQuery(meQueries.detail());
  preloadScene();
}

const roomInfoRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/rooms/$roomId/info',
  validateSearch: validateRangeSearch,
  loader: preloadSceneAndMe,
  component: lazyRouteComponent(() => import('./routes/room-info-page'), 'RoomInfoPage'),
});

const roomInquiryRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/rooms/$roomId/inquiry',
  validateSearch: validateRangeSearch,
  loader: preloadSceneAndMe,
  component: lazyRouteComponent(() => import('./routes/room-inquiry-page'), 'RoomInquiryPage'),
});

/** 내 예약 확인. 확인 토큰은 주소 # 뒤(`#t=`)에 있다 (ADR 26) */
const bookingRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/b/$code',
  component: lazyRouteComponent(() => import('./routes/booking-page'), 'BookingPage'),
});

/** 내 예약: 계정 예약, 로그인 전이면 이 기기에 남긴 예약 */
const myBookingsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/my',
  component: lazyRouteComponent(() => import('./routes/my-bookings-page'), 'MyBookingsPage'),
});

/** 정책 페이지: 취소·환불 규정, 개인정보 처리방침 (계획: 2026-12-08-legal-notice) */
const policyRefundRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/policy/refund',
  component: lazyRouteComponent(() => import('./routes/policy-refund-page'), 'PolicyRefundPage'),
});

const policyTermsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/policy/terms',
  component: lazyRouteComponent(() => import('./routes/policy-terms-page'), 'PolicyTermsPage'),
});

const policyPrivacyRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/policy/privacy',
  component: lazyRouteComponent(() => import('./routes/policy-privacy-page'), 'PolicyPrivacyPage'),
});

/** 사장님 화면 (ADR 31). 사장님 주소에서만 관리자 API가 열린다. 3D 코드를 받지 않게 모두 따로 불러온다 */
const adminRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/admin',
  component: lazyRouteComponent(() => import('./routes/admin-layout'), 'AdminLayout'),
});

/** 예약 확인: 고른 날짜(`?date=`), 열린 예약(`?selected=`), 주 보기(`?view=week`) */
type AdminBookingsSearch = { date?: string; selected?: string; view?: 'week' };

const adminBookingsRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: '/',
  validateSearch: (search: Record<string, unknown>): AdminBookingsSearch => ({
    date: typeof search.date === 'string' ? search.date : undefined,
    selected: typeof search.selected === 'string' ? search.selected : undefined,
    view: search.view === 'week' ? 'week' : undefined,
  }),
  component: lazyRouteComponent(() => import('./routes/admin-bookings-page'), 'AdminBookingsPage'),
});

const adminPendingRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: '/pending',
  component: lazyRouteComponent(() => import('./routes/admin-pending-page'), 'AdminPendingPage'),
});

/** 아트홀 문의: 거르기(`?status=`)와 연 문의(`?selected=`) */
type AdminInquiriesSearch = { status?: InquiryStatus; selected?: string };

const adminInquiriesRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: '/inquiries',
  validateSearch: (search: Record<string, unknown>): AdminInquiriesSearch => ({
    status: INQUIRY_STATUSES.find((s) => s === search.status),
    selected: typeof search.selected === 'string' ? search.selected : undefined,
  }),
  component: lazyRouteComponent(
    () => import('./routes/admin-inquiries-page'),
    'AdminInquiriesPage',
  ),
});

/** 방 사진: 폰은 방 목록, PC는 첫 방으로 바로 간다 */
const adminPhotosRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: '/photos',
  component: lazyRouteComponent(() => import('./routes/admin-photos-page'), 'AdminPhotosPage'),
});

const adminRoomPhotosRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: '/photos/$roomId',
  component: lazyRouteComponent(
    () => import('./routes/admin-room-photos-page'),
    'AdminRoomPhotosPage',
  ),
});

const routeTree = rootRoute.addChildren([
  landingRoute,
  oldLandingRoute,
  homeRoute,
  roomRoute,
  roomTimeRoute,
  roomInfoRoute,
  roomInquiryRoute,
  bookingRoute,
  myBookingsRoute,
  policyRefundRoute,
  policyPrivacyRoute,
  policyTermsRoute,
  adminRoute.addChildren([
    adminBookingsRoute,
    adminPendingRoute,
    adminInquiriesRoute,
    adminPhotosRoute,
    adminRoomPhotosRoute,
  ]),
]);

export function createAppRouter(
  queryClient: QueryClient,
  options: { history?: RouterHistory } = {},
) {
  return createRouter({
    routeTree,
    history: options.history,
    context: { queryClient },
    // 페이지 에러는 그 페이지 자리에 보여준다 (루트 레이아웃·토스트는 남음)
    defaultErrorComponent: RouteErrorState,
    defaultPreload: 'intent',
    // 미리 불러온 데이터의 신선도는 TanStack Query가 관리한다
    defaultPreloadStaleTime: 0,
  });
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof createAppRouter>;
  }
}
