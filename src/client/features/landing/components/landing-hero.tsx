import { ArrowDown } from 'lucide-react';

export type LandingHeroProps = { studioName: string };

/**
 * 첫 장면: 불 꺼진 홀 가운데 빛줄기가 켜지고, 빛이 열리며 오크 벽이 보인다.
 * 스크롤하면 벽이 물러나고 실제 홀 사진과 안내가 올라온다 (연출은 landing.css).
 */
export function LandingHero({ studioName }: LandingHeroProps) {
  return (
    <section className="landing-hero relative bg-stage-night text-stage-paper">
      <div className="landing-hero-pin">
        <div className="landing-hero-stage">
          <div aria-hidden className="landing-scene absolute inset-0">
            <img
              src="/images/landing/mood-slats.webp"
              alt=""
              fetchPriority="high"
              className="landing-open size-full object-cover"
            />
            <div className="landing-dim absolute inset-0 bg-stage-night opacity-0" />
            <div className="landing-curtain landing-curtain-left absolute inset-y-0" />
            <div className="landing-curtain landing-curtain-right absolute inset-y-0" />
          </div>
          <div
            aria-hidden
            className="landing-slit absolute inset-y-0 left-1/2 -ml-0.5 w-1 origin-center opacity-0 motion-safe:opacity-100"
          />
          <div aria-hidden className="landing-shade absolute inset-0" />

          <header className="landing-fade-in landing-fade-in-early absolute inset-x-0 top-0 flex items-center justify-between px-5 py-3 lg:px-10">
            <span className="w-11" aria-hidden />
            <p className="text-center">
              <span className="landing-display block text-[19px] leading-none font-semibold tracking-[3px]">
                {studioName}
              </span>
              <span className="mt-1 block text-[11px] tracking-[2px]">
                PIANO · ORCHESTRA · ART HALL
              </span>
            </p>
            <a
              href="#open-rooms"
              className="flex h-touch-min w-11 items-center justify-end text-small font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stage-paper"
            >
              예약
            </a>
          </header>

          <div className="landing-lift absolute inset-x-5 bottom-[calc(var(--landing-bar-h)+56px)] lg:inset-x-10">
            <div className="mx-auto max-w-5xl">
              <p className="landing-fade-in landing-latin text-[18px] text-stage-glow italic [--landing-delay:0.95s] lg:text-[24px]">
                Rehearse like it’s the stage
              </p>
              <h1 className="landing-fade-in landing-display mt-2.5 text-[48px] leading-[1.2] font-semibold tracking-[-1.6px] [--landing-delay:1.07s] lg:text-[80px]">
                연습도 <br />
                무대처럼
              </h1>
              <p className="landing-fade-in mt-4.5 flex items-center gap-2 text-caption opacity-85 [--landing-delay:1.3s]">
                <ArrowDown aria-hidden className="size-3.5" />
                스크롤하면 홀이 보여요
              </p>
            </div>
          </div>
        </div>

        <figure className="landing-hero-photo m-0">
          <img
            src="/images/studio/hall.webp"
            alt="오크 루버 벽 가운데에 빛이 켜진 아트홀과 검은 그랜드 피아노"
            fetchPriority="low"
            className="size-full object-cover lg:object-[50%_75%]"
          />
        </figure>

        <div className="landing-hero-late lg:text-center">
          <p className="text-caption opacity-85">아트홀 · 40석 · 그랜드 피아노</p>
          <p className="landing-display mt-2 text-[24px] leading-[1.4] font-semibold tracking-[-0.8px]">
            불이 켜지면,
            <br />
            여기가 당신의 무대예요
          </p>
          <a
            href="#open-rooms"
            className="mt-5 flex min-h-13 items-center justify-center rounded-xl bg-stage-paper text-body font-medium text-stage-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stage-paper lg:mx-auto lg:max-w-xs"
          >
            오늘 빈 방 보기
          </a>
        </div>
      </div>
    </section>
  );
}
