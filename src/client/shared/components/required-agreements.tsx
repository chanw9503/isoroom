import { Link } from '@tanstack/react-router';
import { CircleAlert } from 'lucide-react';
import { useId, type ReactNode } from 'react';

import { cn } from '@client/shared/lib/cn';

import type { AgreementKey, Agreements } from '../hooks/use-agreements';

type PolicyPath = '/policy/privacy' | '/policy/refund';

/** 항목 문구와 "보기"로 여는 정책 페이지 */
const AGREEMENT_ITEMS: Record<
  AgreementKey,
  { label: string; policy?: { to: PolicyPath; name: string } }
> = {
  age: { label: '만 14세 이상이에요' },
  privacy: {
    label: '개인정보 수집·이용에 동의해요',
    policy: { to: '/policy/privacy', name: '개인정보 수집·이용 보기' },
  },
  memberPrivacy: {
    label: '회원 개인정보 수집·이용에 동의해요',
    policy: { to: '/policy/privacy', name: '회원 개인정보 수집·이용 보기' },
  },
  refund: {
    label: '취소·환불 규정을 확인했어요',
    policy: { to: '/policy/refund', name: '취소·환불 규정 보기' },
  },
};

export type RequiredAgreementsProps = {
  agreements: Agreements;
  /** 개인정보 동의 바로 아래에 보여 줄 요약: 받는 항목, 목적, 보관 기간 (개인정보보호법 15조 2항) */
  privacySummary: ReactNode;
  /** 동의하지 않으면 못 하는 일. 예: "예약" → "동의하지 않으면 예약할 수 없어요." */
  action: '예약' | '문의' | '로그인';
};

/**
 * 보내기 직전 필수 동의: 전체 동의 + 항목별 체크와 정책 "보기" (계획: 2026-12-08-legal-notice).
 * 예약·문의 폼과 로그인(ADR 38)이 같이 쓴다.
 */
export function RequiredAgreements({
  agreements,
  privacySummary,
  action,
}: RequiredAgreementsProps) {
  const baseId = useId();
  const errorId = `${baseId}-error`;
  const { keys, checked, isComplete, isErrorShown, groupRef, toggle, toggleAll } = agreements;

  return (
    <fieldset ref={groupRef} className="m-0 flex flex-col border-0 p-0">
      <legend className="sr-only">{action} 전 확인</legend>
      <CheckRow id={`${baseId}-all`} isChecked={isComplete} onChange={toggleAll} variant="all">
        전체 동의
      </CheckRow>
      <hr className="m-0 my-1 border-rule" />
      {keys.map((key) => {
        const item = AGREEMENT_ITEMS[key];
        const isMissing = isErrorShown && !checked.has(key);
        return (
          <div key={key} className="flex items-center gap-2">
            <CheckRow
              id={`${baseId}-${key}`}
              isChecked={checked.has(key)}
              onChange={() => toggle(key)}
              variant="item"
              errorId={isMissing ? errorId : undefined}
            >
              <span className="mr-1.5 text-caption font-semibold text-ink-sub">필수</span>
              {item.label}
            </CheckRow>
            {item.policy && (
              // 새 탭으로 열어 적던 입력이 그대로 남게 한다
              <Link
                to={item.policy.to}
                target="_blank"
                rel="noopener"
                aria-label={item.policy.name}
                className="ml-auto inline-flex min-h-11 min-w-11 shrink-0 items-center justify-end text-caption text-ink-muted underline underline-offset-2"
              >
                보기
              </Link>
            )}
          </div>
        );
      })}
      <div className="mt-2 rounded-xl bg-surface px-4 py-3 text-caption text-ink-sub">
        {privacySummary}
        <p className="mt-1">동의하지 않으면 {action}할 수 없어요.</p>
      </div>
      {isErrorShown && (
        <p
          id={errorId}
          role="alert"
          className="mt-2 flex items-start gap-1.5 text-small font-medium text-danger"
        >
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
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
  variant,
  errorId,
  children,
}: {
  id: string;
  isChecked: boolean;
  onChange: () => void;
  /** all: 전체 동의(굵게), item: 필수 항목 하나(빈 칸 포커스 대상) */
  variant: 'all' | 'item';
  /** 빠진 항목이면 오류 문구 id */
  errorId?: string;
  children: ReactNode;
}) {
  return (
    <label
      htmlFor={id}
      className={cn(
        'flex min-h-11 flex-1 cursor-pointer items-center gap-2.5 text-sub',
        variant === 'all' && 'font-bold',
      )}
    >
      <input
        id={id}
        type="checkbox"
        checked={isChecked}
        onChange={onChange}
        data-item={variant === 'item' ? '' : undefined}
        aria-invalid={errorId ? true : undefined}
        aria-describedby={errorId}
        className="size-5.5 shrink-0 accent-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
      />
      <span>{children}</span>
    </label>
  );
}
