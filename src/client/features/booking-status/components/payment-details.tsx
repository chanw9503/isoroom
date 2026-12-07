import type { BookingView } from '@shared/schemas/booking';

import { formatWon } from '@client/shared/lib/money';

import type { useCopy } from '@client/shared/hooks/use-copy';
import { CopyRow } from './copy-row';

export type PaymentDetailsProps = {
  payment: NonNullable<BookingView['payment']>;
  payerName: string | null;
  amount: number;
  accountCopier: ReturnType<typeof useCopy>;
  payerCopier: ReturnType<typeof useCopy>;
};

/** 입금 정보 (시안 S2): 은행 · 계좌번호 · 예금주 · 보낼 때 이름 · 금액 */
export function PaymentDetails({
  payment,
  payerName,
  amount,
  accountCopier,
  payerCopier,
}: PaymentDetailsProps) {
  return (
    <section aria-label="입금 정보" className="rounded-xl bg-surface px-4 py-2">
      <dl className="m-0 divide-y divide-rule">
        <Row term="은행" value={payment.bankName} />
        <CopyRow term="계좌번호" value={payment.bankAccount} copier={accountCopier} isProminent />
        <Row term="예금주" value={payment.bankHolder} />
        {payerName && <CopyRow term="보낼 때 이름" value={payerName} copier={payerCopier} />}
        <Row term="금액" value={formatWon(amount)} />
      </dl>
      {payerName && (
        <p className="border-t border-rule py-3 text-small text-ink-sub">
          보낼 때 이름을 <strong className="font-semibold text-ink">{payerName}</strong>로 바꿔야
          사장님이 바로 확인해요.
        </p>
      )}
    </section>
  );
}

function Row({ term, value }: { term: string; value: string }) {
  return (
    <div className="flex min-h-14 items-center justify-between gap-3 py-2">
      <dt className="text-small text-ink-sub">{term}</dt>
      <dd className="m-0 text-body font-semibold">{value}</dd>
    </div>
  );
}
