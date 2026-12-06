import { getRouteApi, useNavigate } from '@tanstack/react-router';

import { FloorView } from '../features/floor-view/floor-view';
import type { When } from '../features/floor-view/types';
import { parseWhenSearch } from '../features/floor-view/utils/when';
import { useClock } from '../hooks/use-clock';

const homeRoute = getRouteApi('/');

/** 손님 첫 화면: 층 보기. 고른 날짜·시간은 주소(`/?date=&hour=`)에 남는다. */
export function HomePage() {
  const clock = useClock();
  const search = homeRoute.useSearch();
  const navigate = useNavigate();
  const when = parseWhenSearch(search, clock);

  function handleWhenChange(next: When) {
    void navigate({ to: '/', search: { date: next.date, hour: next.hour } });
  }

  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 px-4 pt-4 pb-10 lg:max-w-6xl lg:px-10 lg:pt-8">
      <header className="flex h-touch-min items-center justify-between">
        <h1 className="text-section font-bold">아이소룸</h1>
      </header>
      <FloorView when={when} onWhenChange={handleWhenChange} />
    </main>
  );
}
