import { useQuery } from '@tanstack/react-query';

import { roomQueries } from '@client/api/queries/room-queries';

import { priceFrom } from '../utils/price-from';

/** 방 목록(층 지도와 같은 캐시)에서 최저 시간당 요금. 못 받으면 null */
export function usePriceFrom(): number | null {
  const { data } = useQuery({ ...roomQueries.list(), select: (list) => priceFrom(list.rooms) });
  return data ?? null;
}
