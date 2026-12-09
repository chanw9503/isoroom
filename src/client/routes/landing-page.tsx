import '@fontsource/noto-serif-kr/600.css';
import '@fontsource/cormorant/latin-500.css';
import '@fontsource/cormorant/latin-500-italic.css';
import '../features/landing/landing.css';

import { STUDIO_NAME } from '../features/floor-view/constants';
import { BookingSteps } from '../features/landing/components/booking-steps';
import { HallInvite } from '../features/landing/components/hall-invite';
import { LandingFooter } from '../features/landing/components/landing-footer';
import { LandingHero } from '../features/landing/components/landing-hero';
import { OpenRooms } from '../features/landing/components/open-rooms';
import { PracticeStory } from '../features/landing/components/practice-story';
import { RoomShowcase } from '../features/landing/components/room-showcase';
import { TodayBar } from '../features/landing/components/today-bar';
import { useOpenRooms } from '../features/landing/hooks/use-open-rooms';
import { STUDIO_INFO } from '../features/studio-intro/studio-info';
import { SiteFooter } from '../shared/components/site-footer';

/**
 * 홍보용 랜딩이자 첫 화면 (`/`, ADR 35·40). 인스타그램 링크로 처음 온 손님에게 공간을 먼저 보여주고,
 * 실제 빈 방 수로 예약 목록(`/rooms`)과 방 보기까지 잇는다. 예약 판정은 하지 않는다.
 */
export function LandingPage() {
  const openRooms = useOpenRooms();
  return (
    <div className="bg-stage-paper text-stage-ink">
      <main>
        <LandingHero studioName={STUDIO_NAME} />
        <PracticeStory />
        <OpenRooms
          date={openRooms.date}
          dayWord={openRooms.dayWord}
          rows={openRooms.rows}
          freeCount={openRooms.freeCount}
          isError={openRooms.isError}
          onRetry={openRooms.refetch}
        />
        <RoomShowcase />
        <BookingSteps />
        <HallInvite hallId={openRooms.hallId} />
      </main>
      <LandingFooter studioName={STUDIO_NAME} wayFromStation={STUDIO_INFO.wayFromStation} />
      <SiteFooter studioName={STUDIO_NAME} tone="stage" />
      <TodayBar date={openRooms.date} dayWord={openRooms.dayWord} freeCount={openRooms.freeCount} />
    </div>
  );
}
