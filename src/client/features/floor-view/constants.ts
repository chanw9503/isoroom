/** 업체 이름. POC는 실제 업체(리앙 스튜디오) 하나다. 검색 제목과 같은 값을 쓴다 (ADR 41). 업체 정보 API가 붙으면 그 값으로 바꾼다 */
export { SITE_NAME as STUDIO_NAME } from '@shared/seo/site-name';

/** 고른 시간에 바로 예약할 수 없는 방의 이유 한 줄 (PC 미리보기 카드, 폰 예약 바) */
export const BLOCKED_NOTE = {
  held: '이 시간은 입금을 기다리는 예약이 있어요',
  booked: '이 시간은 예약됐어요',
  inquiry: '사장님께 문의한 뒤 예약해요',
} as const;
