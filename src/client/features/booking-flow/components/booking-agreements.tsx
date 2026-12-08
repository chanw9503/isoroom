import { useId, type ReactNode } from 'react';

import { cn } from '@client/shared/lib/cn';

import type { AgreementKey, Agreements } from '../hooks/use-agreements';

/** 항목 문구와 "보기"로 여는 정책 페이지 */
const AGREEMENT_ITEMS: Record<
  AgreementKey,
  { label: string; policy?: { to: string; name: string } }
> = {
  age: { label: '만 14세 이상이에요' },
  privacy: {
    label: '개인정보 수집·이용에 동의해요',
    policy: { to: '/policy/privacy', name: '개인정보 수집·이용 보기' },
  },
  refund: {
    label: '취소·환불 규정을 확인했어요',
    policy: { to: '/policy/refund', name: '취소·환불 규정 보기' },
  },
};

export type BookingAgreementsProps = { agreements: Agreements };

/** 보내기 직전 필수 동의: 전체 동의 + 항목별 체크와 정책 "보기" (계획: 2026-12-08-legal-notice) */
export function BookingAgreements({ agreements }: BookingAgreementsProps) {
  const errorId = useId();
  const { keys, checked, isComplete, isErrorShown, groupRef, toggle, toggleAll } = agreements;

  return (
    <fieldset
      ref={groupRef}
      aria-describedby={isErrorShown ? errorId : undefined}
      className="m-0 flex flex-col border-0 p-0"
    >
      <legend className="sr-only">예약 전 확인</legend>
      <CheckRow id={`${errorId}-all`} isChecked={isComplete} onChange={toggleAll} isStrong>
        전체 동의
      </CheckRow>
      <hr className="m-0 my-1 border-rule" />
      {keys.map((key) => {
        const item = AGREEMENT_ITEMS[key];
        return (
          <div key={key} className="flex items-center gap-2">
            <CheckRow
              id={`${errorId}-${key}`}
              isChecked={checked.has(key)}
              onChange={() => toggle(key)}
              isItem
            >
              <span className="mr-1.5 text-caption font-semibold text-status-held-ink">필수</span>
              {item.label}
            </CheckRow>
            {item.policy && (
              // 새 탭으로 열어 적던 입력이 그대로 남게 한다
              <a
                href={item.policy.to}
                target="_blank"
                rel="noopener"
                aria-label={item.policy.name}
                className="ml-auto inline-flex min-h-11 shrink-0 items-center px-1 text-caption text-ink-muted underline underline-offset-2"
              >
                보기
              </a>
            )}
          </div>
        );
      })}
      {isErrorShown && (
        <p id={errorId} className="mt-1 text-small font-medium text-danger">
          필수 항목에 모두 동의해 주세요
        </p>
      )}
    </fieldset>
  );
}

function CheckRow({
  id,
  isChecked,
  onChange,
  isStrong = false,
  isItem = false,
  children,
}: {
  id: string;
  isChecked: boolean;
  onChange: () => void;
  isStrong?: boolean;
  isItem?: boolean;
  children: ReactNode;
}) {
  return (
    <label
      htmlFor={id}
      className={cn(
        'flex min-h-11 flex-1 cursor-pointer items-center gap-2.5 text-sub',
        isStrong && 'font-bold',
      )}
    >
      <input
        id={id}
        type="checkbox"
        checked={isChecked}
        onChange={onChange}
        data-item={isItem ? '' : undefined}
        className="size-5.5 shrink-0 accent-ink"
      />
      <span>{children}</span>
    </label>
  );
}
