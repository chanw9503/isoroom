import { Link } from '@tanstack/react-router';

export type HallInviteProps = {
  /** 아트홀 방 id. 받는 중이면 undefined(버튼 자리만), 못 받았으면 null(층 지도로 보냄) */
  hallId: string | null | undefined;
};

const BUTTON_CLASS =
  'landing-rise mt-6 flex min-h-13 items-center justify-center rounded-xl border border-stage-paper text-body font-medium lg:max-w-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stage-paper';

/** 아트홀 대관 안내. 남색 면 */
export function HallInvite({ hallId }: HallInviteProps) {
  return (
    <section className="mt-18 bg-stage-ink px-5 pt-13 pb-14 text-stage-paper lg:mt-24 lg:px-10 lg:py-24">
      <div className="mx-auto max-w-3xl">
        <p className="landing-latin landing-rise text-[17px] text-stage-gold italic">
          Art hall · 40 seats
        </p>
        <h2 className="landing-display landing-rise mt-2 text-[30px] leading-[1.35] font-semibold tracking-[-0.8px] lg:text-[40px]">
          작은 연주회를
          <br />
          여기서 열어요
        </h2>
        <p className="landing-rise mt-3.5 text-sub leading-[1.75] text-stage-sub-on-ink">
          발표회, 입시 실기 리허설, 레슨 연주회. 날짜와 인원을 알려주시면 확인 후 연락드려요.
        </p>
        {hallId === undefined ? (
          <div aria-hidden className="mt-6 min-h-13" />
        ) : hallId === null ? (
          <Link to="/" className={BUTTON_CLASS}>
            아트홀 대관 문의하기
          </Link>
        ) : (
          <Link to="/rooms/$roomId/inquiry" params={{ roomId: hallId }} className={BUTTON_CLASS}>
            아트홀 대관 문의하기
          </Link>
        )}
      </div>
    </section>
  );
}
