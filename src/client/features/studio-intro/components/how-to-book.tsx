import { POLICY } from '@shared/constants/policy-defaults';

const PAYMENT_WINDOW_HOURS = POLICY.paymentWindowMinutes / 60;

const STEPS = [
  { title: '방 고르기', body: '사진이나 배치에서 빈 방을 골라 악기와 크기를 봐요.' },
  {
    title: '시간 고르고 신청',
    body: '이어지는 시간을 고르고 이름과 연락처를 넣어요. 신청하면 그 시간을 잡아 둬요.',
  },
  { title: '계좌로 입금', body: '입금이 확인되면 확정 메일과 출입 안내가 와요.' },
] as const;

/** 지도 아래: 예약이 어떻게 흘러가는지 3단계 */
export function HowToBook() {
  return (
    <section aria-labelledby="how-to-book-title" className="flex flex-col gap-4">
      <h2 id="how-to-book-title" className="text-section font-bold">
        이렇게 예약해요
      </h2>
      <ol className="flex flex-col gap-4">
        {STEPS.map((step, i) => (
          <li key={step.title} className="flex gap-3">
            <span
              aria-hidden
              className="flex size-7 shrink-0 items-center justify-center rounded-full bg-ink text-caption font-bold text-on-ink"
            >
              {i + 1}
            </span>
            <div>
              <h3 className="text-sub font-semibold">{step.title}</h3>
              <p className="text-small text-ink-sub">{step.body}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="rounded-xl bg-surface px-4 py-3 text-caption text-ink-sub">
        신청 후 {PAYMENT_WINDOW_HOURS}시간 안에 입금이 확인되지 않으면 신청이 자동으로 취소되고
        시간이 다시 열려요.
      </p>
    </section>
  );
}
