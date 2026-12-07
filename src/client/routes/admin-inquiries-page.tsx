import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { ChevronLeft } from 'lucide-react';
import { useState, type ReactNode } from 'react';

import type { InquiryStatus } from '@shared/constants/booking-status';
import type { AdminInquiry, ApprovedInquiry } from '@shared/schemas/admin';

import { roomQueries } from '../api/queries/room-queries';
import { Button, buttonVariants } from '../shared/ui/button';
import { adminQueries } from '../features/admin/api/admin-queries';
import { ChoiceChips } from '../features/admin/components/choice-chips';
import { InquiryApproved } from '../features/admin/components/inquiry-approved';
import { InquiryList } from '../features/admin/components/inquiry-list';
import { InquiryReview } from '../features/admin/components/inquiry-review';
import { STUDIO_NAME } from '../features/floor-view/constants';
import { useClock } from '../shared/hooks/use-clock';
import { useIsDesktop } from '../shared/hooks/use-is-desktop';

const EMPTY_TEXT: Record<InquiryStatus, string> = {
  open: '접수된 문의가 없어요',
  approved: '승인한 문의가 없어요',
  rejected: '거절한 문의가 없어요',
};

/** 방금 승인한 문의. 목록에서 빠져도 안내 문장을 계속 보여 준다 */
type JustApproved = { inquiry: AdminInquiry; result: ApprovedInquiry };

/**
 * 아트홀 문의 (시안 4-11·4-6·4-13·4-15). 거르기(`?status=`)와 연 문의(`?selected=`)는 주소에 남는다.
 * 폰은 목록 → 상세로 넘어가고, PC는 왼쪽 목록 + 오른쪽 상세.
 */
export function AdminInquiriesPage() {
  const isDesktop = useIsDesktop();
  const clock = useClock();
  const navigate = useNavigate({ from: '/admin/inquiries' });
  const search = useSearch({ from: '/admin/inquiries' });
  const status: InquiryStatus = search.status ?? 'open';
  const selectedId = search.selected;
  const [justApproved, setJustApproved] = useState<JustApproved | null>(null);

  const list = useQuery(adminQueries.inquiriesByStatus(status));
  const openList = useQuery(adminQueries.inquiriesByStatus('open'));
  const rooms = useQuery(roomQueries.list());
  const openCount = openList.data?.inquiries.length;

  const selected = list.data?.inquiries.find((i) => i.id === selectedId);
  const hourlyRateOf = (roomId: string) =>
    rooms.data?.rooms.find((r) => r.id === roomId)?.hourlyRate ?? 0;

  const backToList = (
    <Link
      to="/admin/inquiries"
      search={{ status }}
      aria-label="목록으로"
      className={buttonVariants({ variant: 'ghost', size: 'icon', className: '-ml-3 text-ink' })}
    >
      <ChevronLeft aria-hidden className="size-6" />
    </Link>
  );
  const leading = isDesktop ? undefined : backToList;

  function detail(): ReactNode {
    if (justApproved && justApproved.inquiry.id === selectedId) {
      return (
        <section aria-label="아트홀 문의 상세" className="flex flex-col lg:px-8 lg:py-6">
          <header className="flex items-start gap-1 px-5 pt-4 pb-3 lg:px-0 lg:pt-0">
            {leading}
            <div>
              <h2 className="text-page-title font-bold">{justApproved.inquiry.customerName}</h2>
              <p className="text-small text-ink-muted">아트홀 문의 · 승인함</p>
            </div>
          </header>
          <div className="lg:max-w-xl">
            <InquiryApproved result={justApproved.result} studioName={STUDIO_NAME} />
          </div>
        </section>
      );
    }
    if (!list.data || !rooms.data) {
      return list.isError || rooms.isError ? (
        <LoadError onRetry={() => void Promise.all([list.refetch(), rooms.refetch()])} />
      ) : (
        <p className="px-5 py-10 text-center text-sub text-ink-muted">불러오는 중…</p>
      );
    }
    if (!selected) {
      return (
        <div className="flex flex-col items-start gap-2 px-5 py-6">
          {leading}
          <p className="text-sub text-ink-sub">
            이미 처리됐거나 지워진 문의예요. 목록에서 다시 골라 주세요.
          </p>
        </div>
      );
    }
    return (
      <InquiryReview
        key={selected.id}
        inquiry={selected}
        hourlyRate={hourlyRateOf(selected.roomId)}
        leading={leading}
        onApproved={(result) => setJustApproved({ inquiry: selected, result })}
        onRejected={() => void navigate({ search: { status } })}
      />
    );
  }

  const listPane = (
    <div className="flex flex-col">
      <header className="flex flex-col gap-3.5 px-5 pt-8 pb-4 lg:px-4 lg:pt-5.5">
        <div>
          <h1 className="text-page-title font-bold">아트홀 문의</h1>
          <p className="mt-0.5 text-small text-ink-muted lg:hidden">
            접수된 문의를 승인하거나 거절해요
          </p>
        </div>
        <ChoiceChips<InquiryStatus>
          label="상태"
          isLabelHidden
          value={status}
          onChange={(next) => void navigate({ search: { status: next } })}
          options={[
            {
              value: 'open',
              label: (
                <>
                  접수{' '}
                  {openCount !== undefined && openCount > 0 && (
                    <span className="text-small font-medium opacity-75">
                      {openCount}
                      <span className="sr-only">건</span>
                    </span>
                  )}
                </>
              ),
            },
            { value: 'approved', label: '승인' },
            { value: 'rejected', label: '거절' },
          ]}
        />
      </header>
      {list.isPending ? (
        <p className="px-5 py-10 text-center text-sub text-ink-muted">불러오는 중…</p>
      ) : list.isError ? (
        <LoadError onRetry={() => void list.refetch()} />
      ) : list.data.inquiries.length === 0 ? (
        <p className="px-5 py-10 text-center text-sub text-ink-muted">{EMPTY_TEXT[status]}</p>
      ) : (
        <InquiryList
          inquiries={list.data.inquiries}
          status={status}
          selectedId={selectedId}
          clock={clock}
        />
      )}
    </div>
  );

  if (!isDesktop) {
    return <main className="flex min-w-0 flex-1 flex-col">{selectedId ? detail() : listPane}</main>;
  }
  return (
    <main className="flex min-w-0 flex-1">
      <div className="w-96 shrink-0 border-r border-rule">{listPane}</div>
      <div className="flex min-w-0 flex-1 flex-col">
        {selectedId ? (
          detail()
        ) : (
          <p className="px-8 py-10 text-sub text-ink-muted">왼쪽에서 문의를 골라 주세요</p>
        )}
      </div>
    </main>
  );
}

function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 px-5 py-10 text-center">
      <p className="text-sub text-ink-sub">아트홀 문의를 불러오지 못했어요.</p>
      <Button variant="secondary" onClick={onRetry}>
        다시 시도
      </Button>
    </div>
  );
}
