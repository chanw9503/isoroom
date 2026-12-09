/** 예약 확인처럼 남에게 보이면 안 되는 페이지·API: 주소가 다른 사이트로 새지 않고 검색에 잡히지 않게 한다 */
export const PRIVATE_PAGE_HEADERS = {
  'Referrer-Policy': 'no-referrer',
  'X-Robots-Tag': 'noindex',
} as const;
