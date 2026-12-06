/** `8000` → `8,000원`. 시간 규칙(toLocaleString 금지)과 겹치지 않게 직접 쉼표를 넣는다 */
export function wonLabel(amount: number): string {
  return `${String(amount).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}원`;
}
