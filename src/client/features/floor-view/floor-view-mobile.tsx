import type { ReactNode } from 'react';

export type FloorViewMobileProps = {
  heading: ReactNode;
  whenButton: ReactNode;
  summary: ReactNode;
  map: ReactNode;
  /** 층 보기 구역 아래에 붙어 있는 예약 바 */
  bookingBar: ReactNode;
};

/** 폰 틀: 제목, 날짜·시간 버튼, 빈 방 수, 세로 지도, 아래 예약 바 (배치만) */
export function FloorViewMobile({
  heading,
  whenButton,
  summary,
  map,
  bookingBar,
}: FloorViewMobileProps) {
  return (
    <section className="flex flex-col gap-4">
      {heading}
      {whenButton}
      {summary}
      {map}
      {bookingBar}
    </section>
  );
}
