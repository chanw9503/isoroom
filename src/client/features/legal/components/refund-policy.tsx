import { BUSINESS_INFO, REFUND_PERIOD, REFUND_RULES } from '@client/shared/lib/business-info';

import { PolicySection } from './policy-section';

/** 취소·환불 규정: 기간별 돌려받는 비율 표 한 장과 환불 방법 */
export function RefundPolicy() {
  return (
    <>
      <p className="-mt-3 text-sub text-ink-sub">이용 시작 시각을 기준으로 계산해요.</p>
      <table className="w-full text-body">
        <thead>
          <tr className="border-b border-rule text-left text-caption text-ink-muted">
            <th scope="col" className="py-2.5 font-medium">
              언제 취소하나요
            </th>
            <th scope="col" className="py-2.5 text-right font-medium">
              돌려받는 금액
            </th>
          </tr>
        </thead>
        <tbody>
          {REFUND_RULES.map((rule) => (
            <tr key={rule.when} className="border-b border-rule">
              <td className="py-3">{rule.when}</td>
              <td className="py-3 text-right font-semibold">{rule.refund}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <PolicySection title="이렇게 환불해요">
        <p>
          손님이 알려 준 계좌로 {REFUND_PERIOD} 안에 보내 드려요. 가게 사정으로 방을 쓰지 못하게
          되면 전액 돌려드려요.
        </p>
      </PolicySection>
      <PolicySection title="취소와 문의">
        <p>{BUSINESS_INFO.phone} 또는 인스타그램 메시지로 예약번호와 함께 알려 주세요.</p>
      </PolicySection>
    </>
  );
}
