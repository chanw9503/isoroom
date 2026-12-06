/** `24,000원`. 화면 표시용 (금액 계산은 서버, 절대 규칙 3) */
export function formatWon(amount: number): string {
  return `${String(Math.round(amount)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}원`;
}
