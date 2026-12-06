/** 입금자명 이름 부분의 최대 글자 수 (은행 표시 칸 7자 = 이름 3자 + 번호 4자리, ADR 0027) */
const NAME_CHARS = 3;

/** 입금자명: 이름(빈칸 없이) 앞 3자 + 예약번호 뒤 4자리. 예) 홍길동1234, Ale1234 */
export function payerName(name: string, bookingCode: string): string {
  const head = Array.from(name.normalize('NFC').replace(/\s/g, '')).slice(0, NAME_CHARS).join('');
  return `${head}${bookingCode.slice(-4)}`;
}
