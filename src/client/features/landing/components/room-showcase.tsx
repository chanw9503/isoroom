import { ROOM_SHOWCASE } from '../constants';

/** 방 둘러보기: 스크롤을 따라 카드가 가로로 흐른다. 연출이 없으면 손가락으로 민다 */
export function RoomShowcase() {
  return (
    <section aria-labelledby="room-showcase-title" className="landing-track-section mt-18 lg:mt-24">
      <div className="landing-track-pin">
        <div className="mx-auto w-full max-w-[1592px]">
          <div className="flex items-end justify-between px-5 pb-6 lg:px-10">
            <h2
              id="room-showcase-title"
              className="landing-display text-[30px] leading-[1.3] font-semibold tracking-[-0.8px] lg:text-[40px]"
            >
              방을
              <br />
              골라 보세요
            </h2>
            <span className="landing-latin text-[18px] text-stage-brass italic">6 rooms</span>
          </div>
          <div className="landing-track-viewport">
            <ul className="landing-track flex w-max gap-4 px-5 lg:gap-6 lg:px-10">
              {ROOM_SHOWCASE.map((room) => (
                <li key={room.title} className="w-75 lg:w-90">
                  <img
                    src={room.image}
                    alt={room.alt}
                    loading="lazy"
                    className="h-[min(400px,48dvh)] w-full rounded object-cover lg:h-[min(440px,52dvh)]"
                  />
                  <p className="landing-display mt-3.5 text-[22px] font-semibold">{room.title}</p>
                  <p className="mt-1 text-caption text-stage-sub">{room.note}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
