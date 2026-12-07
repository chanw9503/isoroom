import { cn } from '@client/shared/lib/cn';

import { BOOKING_STEPS } from '../constants';

/** 예약 3단계 */
export function BookingSteps() {
  return (
    <section className="mx-auto max-w-3xl px-5 pt-6 lg:px-10 lg:pt-12">
      <h2 className="landing-display landing-rise text-[26px] font-semibold tracking-[-0.8px] lg:text-[32px]">
        예약은 세 번이면 끝나요
      </h2>
      <ol className="mt-5 border-b border-stage-rule">
        {BOOKING_STEPS.map((step, i) => (
          <li
            key={step.title}
            className={cn(
              'landing-rise flex gap-4 border-t py-4.5',
              i === 0 ? 'border-stage-ink' : 'border-stage-rule',
            )}
          >
            <span aria-hidden className="landing-latin w-5.5 text-[30px] leading-none">
              {i + 1}
            </span>
            <div>
              <p className="text-body font-medium">{step.title}</p>
              <p className="mt-1 text-small leading-[1.6] text-stage-sub">{step.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
