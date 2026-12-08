// 사업자정보와 환불 기준 (화면 맨 아래, 정책 페이지, 예약 동의가 같이 쓴다).
// 대괄호 값은 아직 사장님에게 받지 못한 자리 표시다. 받으면 이 파일만 바꾼다.
export const BUSINESS_INFO = {
  companyName: '[상호]',
  representative: '[대표자]',
  registrationNumber: '[000-00-00000]',
  mailOrderNumber: '[신고번호]',
  address: '[사업장 주소]',
  phone: '[010-0000-0000]',
  email: '[메일 주소]',
  privacyOfficer: '[개인정보 보호책임자]',
  /** 처리방침 시행일 */
  policyEffectiveDate: '[시행일]',
} as const;

/** 이용 시작 시각을 기준으로 취소하면 돌려받는 금액. 위에서부터 이른 순서 */
export const REFUND_RULES = [
  { when: '입금 전', refund: '바로 취소돼요 (낸 돈 없음)' },
  { when: '이용 [3]일 전까지', refund: '[100]%' },
  { when: '이용 [2]일 전', refund: '[50]%' },
  { when: '이용 전날·당일', refund: '[환불 없음]' },
] as const;

/** 손님 정보는 이용일로부터 이 기간이 지나면 지운다 (예약 동의 요약과 처리방침이 같이 쓴다) */
export const RETENTION_PERIOD = '1년';

/** 환불은 손님이 알려 준 계좌로 이 기간 안에 보낸다 */
export const REFUND_PERIOD = '[3영업일]';
