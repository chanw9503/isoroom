---
paths:
  - "src/client/**"
---

# 데이터 조회 (TanStack Query)

결정: `docs/adr/0013-query-factories.md`

## 쿼리 키

- 키는 문자열로 직접 쓰지 않는다. `queryOptions` 팩토리로만 만든다.
  - 한 기능만 쓰는 것: `features/<기능>/api/xxx-queries.ts`, 저장은 `xxx-mutations.ts`
  - 여러 기능이 쓰는 것(빈 시간, 방 목록): `api/queries/` — 기능마다 복사하지 않는다
  - 이름은 camelCase (`slotQueries`)
- 키는 계층: `도메인 → 업체 → 대상 → {조건}`. 조건은 마지막에 객체 하나, 이름은 API 파라미터와 같게.

```ts
export const slotQueries = {
  all: () => ['slots'] as const,
  byStudio: (studioSlug: string) => [...slotQueries.all(), studioSlug] as const,
  byDate: (studioSlug: string, date: KstDate) =>
    queryOptions({
      queryKey: [...slotQueries.byStudio(studioSlug), { date }] as const,
      queryFn: () => fetchAvailability(studioSlug, date),
      staleTime: 30_000,
    }),
};
```

- 무효화는 상위 키로 (`slotQueries.byStudio(slug)`).

## 캐싱

| 데이터 | staleTime | 새로 고침 |
| --- | --- | --- |
| 업체·방 정보, 사진 | 1시간 | 안 함 |
| 빈 시간표 (손님) | 30초 | 탭 복귀 시, 화면이 보일 때 1분마다 |
| 내 예약 상태 | 0 | 입금 대기 중일 때만 30초마다, 확정되면 멈춤 |
| 사장님 시간표 | 15초 | 탭 복귀 시 |

- 전역 기본 staleTime 30초. 백그라운드 탭에서는 주기 새로 고침을 멈춘다. 캐시는 브라우저에 저장하지 않는다.

## 패턴

- 날짜·방을 바꿀 때 `placeholderData: keepPreviousData`. 단 **`isPlaceholderData`인 동안 시간칸은 누를 수 없게** 한다 (이전 날짜 칸을 누르는 사고 방지).
- 방 상세는 목록 캐시를 `initialData` + `initialDataUpdatedAt`으로 먼저 쓴다.
- 라우트 loader에서 `ensureQueryData`. 3D에서 방에 마우스를 올리거나 날짜를 고를 때 `prefetchQuery`.
- 계산은 컴포넌트 밖에 둔 `select` 함수로 (예: 시간표 → `Map<roomId, status>`).
- 페이지 필수 데이터만 `useSuspenseQuery`, 위젯은 `useQuery`.
- **낙관적 업데이트는 쓰지 않는다** (손님 예약, 사장님 빠른 입력, 입금 확인 모두). 돈과 시간이 걸린 변경은 서버 결과를 받은 뒤 무효화하고, 그동안 버튼에 진행 표시를 한다.
- 예약 신청 mutation은 `Idempotency-Key`를 **mutationFn 밖에서** 만든다 (폼 제출 의도마다 하나, 선택이 바뀌면 새로). mutationFn 안에서 만들면 재시도마다 새 키가 된다.

## 상태를 어디에 둘지

| 종류 | 위치 |
| --- | --- |
| 서버 데이터 | TanStack Query만. Zustand에 복사하지 않는다 |
| 공유·새로고침에도 남아야 하는 선택 (방, 날짜, 시간) | URL search params (TanStack Router) |
| 잠깐 쓰는 화면 상태 (시트 열림, 마우스 올린 방, 카메라) | Zustand (`stores/`) |
