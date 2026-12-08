import { Link } from '@tanstack/react-router';
import { ChevronDown } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';

import { cn } from '../lib/cn';
import { BUSINESS_INFO } from '../lib/business-info';

export type SiteFooterProps = {
  studioName: string;
  /** plain: 첫 화면·내 예약·정책 페이지(옅은 면), stage: 랜딩 색과 폭 (ADR 35) */
  tone?: 'plain' | 'stage';
};

/** 손님 화면 맨 아래: 정책 링크와 접어 둔 사업자정보 (전자상거래법 표시 사항) */
export function SiteFooter({ studioName, tone = 'plain' }: SiteFooterProps) {
  const [isOpen, setIsOpen] = useState(false);
  const detailsId = useId();
  const isStage = tone === 'stage';

  return (
    <footer
      className={cn(
        'text-caption',
        isStage ? 'bg-stage-paper text-stage-sub' : 'bg-surface text-ink-muted',
      )}
    >
      <div
        className={cn(
          'mx-auto flex max-w-md flex-col gap-2 px-5 pt-5 lg:px-10',
          // 랜딩은 아래 고정 바가 안전 영역을 맡는다
          isStage
            ? 'pb-6 lg:max-w-3xl'
            : 'pb-[calc(24px+env(safe-area-inset-bottom))] lg:max-w-6xl',
        )}
      >
        <nav aria-label="약관과 정책" className="-ml-2 flex gap-1">
          <FooterLink to="/policy/privacy" isStrong isStage={isStage}>
            개인정보 처리방침
          </FooterLink>
          <FooterLink to="/policy/refund" isStage={isStage}>
            취소·환불 규정
          </FooterLink>
          <FooterLink to="/policy/terms" isStage={isStage}>
            이용약관
          </FooterLink>
        </nav>
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={detailsId}
          onClick={() => setIsOpen((open) => !open)}
          className={cn(
            'inline-flex min-h-11 items-center gap-1 self-start text-small font-semibold',
            FOCUS_RING,
            isStage ? 'text-stage-ink' : 'text-ink-sub',
          )}
        >
          {studioName} 사업자 정보
          <ChevronDown
            aria-hidden
            className={cn(
              'size-4 transition-transform duration-(--duration-panel) motion-reduce:transition-none',
              isOpen && 'rotate-180',
            )}
          />
        </button>
        {isOpen && (
          <div id={detailsId}>
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 [&_dd]:break-words">
              <InfoRow label="상호">
                {BUSINESS_INFO.companyName} · 대표 {BUSINESS_INFO.representative}
              </InfoRow>
              <InfoRow label="사업자등록번호">{BUSINESS_INFO.registrationNumber}</InfoRow>
              <InfoRow label="통신판매업 신고">{BUSINESS_INFO.mailOrderNumber}</InfoRow>
              <InfoRow label="주소">{BUSINESS_INFO.address}</InfoRow>
              <InfoRow label="연락처">
                {BUSINESS_INFO.phone} · {BUSINESS_INFO.email}
              </InfoRow>
              <InfoRow label="개인정보 보호책임자">{BUSINESS_INFO.privacyOfficer}</InfoRow>
            </dl>
            <p className="mt-2">
              입금은 {studioName} 계좌로 직접 받고, 예약·환불도 {studioName}에서 책임져요.
            </p>
          </div>
        )}
      </div>
    </footer>
  );
}

/** 버튼과 같은 포커스 표시 */
const FOCUS_RING =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink';

function FooterLink({
  to,
  isStrong = false,
  isStage,
  children,
}: {
  to: '/policy/privacy' | '/policy/refund' | '/policy/terms';
  isStrong?: boolean;
  isStage: boolean;
  children: string;
}) {
  return (
    <Link
      to={to}
      className={cn(
        'inline-flex min-h-11 items-center px-2 text-small underline-offset-2 hover:underline',
        FOCUS_RING,
        isStrong ? 'font-bold' : 'font-medium',
        isStage ? 'text-stage-ink' : 'text-ink-sub',
      )}
    >
      {children}
    </Link>
  );
}

function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </>
  );
}
