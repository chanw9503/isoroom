import { keepPreviousData, useQuery } from '@tanstack/react-query';

import type { KstDate } from '@shared/time/kst';

import { floorViewQueries } from '../api/floor-view-queries';

/**
 * 층 지도가 데이터를 받는 유일한 곳. 날짜를 바꾸는 동안 이전 지도를 보여주되,
 * `isPlaceholderData`인 동안에는 방을 누를 수 없게 한다 (이전 날짜 상태로 고르는 사고 방지).
 */
export function useFloorView(date: KstDate) {
  return useQuery({ ...floorViewQueries.byDate(date), placeholderData: keepPreviousData });
}
