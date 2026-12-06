/** 입금자명: 이름(빈칸 없이) + 예약번호 뒤 4자리. 예) 홍길동1234 */
export function payerName(name: string, bookingCode: string): string {
  return `${name.replace(/\s/g, '')}${bookingCode.slice(-4)}`;
}
