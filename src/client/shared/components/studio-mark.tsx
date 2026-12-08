/**
 * 업체 이름 옆에 붙는 동그란 로고 (리앙 스튜디오 인스타 프로필 로고의 가운데 그림). 이름이 바로 옆에 있어 읽어 주지 않는다.
 * 로고를 바꿀 땐 파일 이름도 바꾼다 (/images/* 는 캐시가 길다).
 */
export function StudioMark() {
  return (
    <img
      src="/images/brand/lien-mark-96.webp"
      alt=""
      width={28}
      height={28}
      decoding="async"
      className="size-7 shrink-0 rounded-full ring-1 ring-rule"
    />
  );
}
