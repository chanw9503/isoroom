import type { CSSProperties } from 'react';

const SLAT_COUNT = 10;

/** 홀과 같은 재료로 만든 연습실: 한 문장과, 오크 살이 차례로 걷히는 아치 사진 */
export function PracticeStory() {
  return (
    <section className="mx-auto max-w-5xl lg:grid lg:grid-cols-2 lg:items-center lg:gap-16 lg:px-10 lg:py-24">
      <div className="px-5 pt-22 pb-10 lg:p-0">
        <p className="landing-display landing-rise text-[28px] leading-[1.55] font-semibold tracking-[-0.8px] lg:text-[36px]">
          홀과 같은 오크 벽,
          <br />
          같은 빛으로
          <br />
          연습실을 만들었어요.
        </p>
        <p className="landing-rise mt-4.5 text-sub leading-[1.75] text-stage-sub">
          매일 연습하는 방에서 무대의 감각을 익히세요. 예약 전에 3D로 방을 돌려 볼 수 있어요.
        </p>
      </div>

      <figure className="relative mx-5 overflow-hidden rounded-t-[180px] lg:mx-0">
        <img
          src="/images/studio/practice-room.webp"
          alt="오크 루버 벽과 아치형 거울, 보면대가 있는 관현악 연습실"
          loading="lazy"
          className="aspect-[4/5] w-full object-cover object-[50%_65%]"
        />
        <div aria-hidden className="landing-slats absolute inset-0 grid-cols-10">
          {Array.from({ length: SLAT_COUNT }, (_, i) => (
            <i key={i} className="landing-slat block" style={{ '--i': i } as CSSProperties} />
          ))}
        </div>
        <figcaption className="absolute bottom-3 left-3 rounded-full bg-stage-paper/90 px-3 py-1.5 text-caption">
          관현악 A
        </figcaption>
      </figure>
    </section>
  );
}
