export type LandingFooterProps = { studioName: string; wayFromStation: string };

/** 업체 이름·주소 자리. 실제 업체 정보는 쓰지 않는다 (ADR 35) */
export function LandingFooter({ studioName, wayFromStation }: LandingFooterProps) {
  return (
    <footer className="mx-auto max-w-3xl px-5 pt-10 pb-8 text-caption leading-[1.8] text-stage-sub lg:px-10">
      <p className="landing-display mb-2.5 text-[18px] font-semibold tracking-[3px] text-stage-ink">
        {studioName}
      </p>
      <p>[주소] · {wayFromStation}</p>
      <p>매일 10:00~22:00 · [@인스타그램]</p>
    </footer>
  );
}
