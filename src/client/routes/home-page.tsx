import { getRouteApi, useNavigate } from '@tanstack/react-router';
import { Box } from 'lucide-react';

import { STUDIO_NAME } from '../features/floor-view/constants';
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
    <>
      <header className="border-b border-rule">
        <div className="mx-auto flex h-13 max-w-md items-center gap-2 px-4 lg:max-w-6xl lg:px-10">
          <Box aria-hidden className="size-5 text-oak" />
          <h1 className="text-section font-bold">{STUDIO_NAME}</h1>
        </div>
      </header>
      <main className="mx-auto flex max-w-md flex-col px-4 pt-3 pb-6 lg:max-w-6xl lg:px-10 lg:pt-6">
        <FloorView when={when} onWhenChange={handleWhenChange} />
      </main>
    </>
  );
}
