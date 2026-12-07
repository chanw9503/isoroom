import { Link } from '@tanstack/react-router';
import { Check } from 'lucide-react';
import { useEffect, useRef } from 'react';

import type { ApprovedInquiry } from '@shared/schemas/admin';

import { Button, buttonVariants } from '@client/shared/ui/button';
import { useClock } from '@client/shared/hooks/use-clock';
import { useCopy } from '@client/shared/hooks/use-copy';

import { guestMessage } from '../utils/inquiry';

export type InquiryApprovedProps = {
  result: ApprovedInquiry;
  studioName: string;
};

/**
 * 승인한 뒤 (시안 4-13): 손님에게 보낼 안내 문장과 "안내 복사"·"문자로 보내기".
 * 메일은 M5부터라 지금은 사장님이 직접 보낸다.
 */
export function InquiryApproved({ result, studioName }: InquiryApprovedProps) {
  const clock = useClock();
  const copier = useCopy();
  const messageRef = useRef<HTMLParagraphElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  // 승인 결과를 읽기 프로그램이 바로 읽도록 제목으로 포커스를 옮긴다
  useEffect(() => {
    titleRef.current?.focus();
  }, []);
  const message = guestMessage({ studioName, clock, booking: result });
  // iOS와 안드로이드 모두 본문을 받는 모양 (`?&body=`)
  const smsHref = `sms:${result.phone ?? ''}?&body=${encodeURIComponent(message)}`;

  return (
    <section
      aria-labelledby="approved-title"
      className="flex flex-col gap-4 px-5 pt-2 pb-6 lg:px-0"
    >
      <h3
        ref={titleRef}
        id="approved-title"
        tabIndex={-1}
        className="flex items-center gap-2.5 text-page-title font-bold outline-none"
      >
        <Check aria-hidden className="size-7 text-status-open-ink" />
        승인했어요
      </h3>
      <p className="text-sub text-ink-sub">
        입금 대기 예약이 생겼어요. <b className="text-ink">
          손님에게 아래 안내를 직접 보내 주세요
        </b>{' '}
        (메일 안내는 다음 업데이트부터).
      </p>
      <p
        ref={messageRef}
        className="rounded-2xl bg-surface px-4 py-3.5 text-sub leading-relaxed whitespace-pre-line"
      >
        {message}
      </p>
      <Button size="cta" onClick={() => void copier.copy(message, messageRef.current)}>
        안내 복사
      </Button>
      <output className="-mt-2 text-center text-small text-ink-sub empty:hidden">
        {copier.status === 'copied'
          ? '복사했어요'
          : copier.status === 'blocked'
            ? '복사가 막혀 있어요. 안내 문장을 길게 눌러 복사해 주세요'
            : ''}
      </output>
      {result.phone && (
        <a href={smsHref} className={buttonVariants({ variant: 'outline', size: 'cta' })}>
          문자로 보내기
        </a>
      )}
      <Link
        to="/admin/inquiries"
        search={{ status: 'open' }}
        className={buttonVariants({ variant: 'link', className: 'self-center' })}
      >
        문의 목록으로
      </Link>
    </section>
  );
}
