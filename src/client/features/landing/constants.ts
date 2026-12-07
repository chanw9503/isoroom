/**
 * 방 둘러보기 카드. 방 종류별 분위기 사진이다 (예약 판정과 무관한 홍보 문구).
 * 건반·보면대 사진은 AI로 만든 자리 표시다. 출시 전에 실제 방 사진으로 바꾼다 (ADR 35).
 */
export const ROOM_SHOWCASE = [
  {
    title: '아트홀',
    note: '연주회 · 발표회 · 40석 · 문의 후 예약',
    image: '/images/studio/hall.webp',
    alt: '오크 벽과 그랜드 피아노가 있는 아트홀',
  },
  {
    title: '그랜드룸',
    note: '그랜드 피아노 · 레슨 · 4명',
    image: '/images/landing/mood-keys.webp',
    alt: '그랜드 피아노 건반',
  },
  {
    title: '관현악 A · B',
    note: '합주 · 앙상블 · 6명',
    image: '/images/studio/practice-room.webp',
    alt: '보면대가 놓인 관현악 연습실',
  },
  {
    title: '피아노 1 · 2',
    note: '개인 연습 · 2명',
    image: '/images/landing/mood-stand.webp',
    alt: '악보가 놓인 보면대',
  },
] as const;

export const BOOKING_STEPS = [
  { title: '방 고르기', body: '빈 방을 눌러 악기와 크기를 봐요.' },
  { title: '시간 고르고 신청', body: '이름과 연락처만 있으면 돼요.' },
  { title: '계좌로 입금', body: '확인되면 확정 메일과 출입 안내가 와요.' },
] as const;
