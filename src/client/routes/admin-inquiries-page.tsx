import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { ChevronLeft } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';

import type { InquiryStatus } from '@shared/constants/booking-status';
import type { AdminInquiry, ApprovedInquiry } from '@shared/schemas/admin';

import { roomQueries } from '../api/queries/room-queries';
import { Button, buttonVariants } from '../shared/ui/button';
import { adminQueries } from '../features/admin/api/admin-queries';
import { AdminEmptyState } from '../features/admin/components/admin-empty-state';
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
  // PC는 오른쪽이 비지 않게 첫 문의를 연다 (주소를 바꿔 끼워 뒤로 가기가 쌓이지 않게)
  const firstId = list.data?.inquiries[0]?.id;
  const isAutoOpenNeeded = isDesktop && !selectedId && firstId !== undefined;
  useEffect(() => {
    if (isAutoOpenNeeded) void navigate({ search: { status, selected: firstId }, replace: true });
  }, [isAutoOpenNeeded, firstId, status, navigate]);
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
        onRejected={() => {
          // 목록을 다시 받기 전이라 거절한 문의가 아직 목록에 있다. PC는 다음 문의를 직접 고른다
          const next = isDesktop
            ? list.data?.inquiries.find((i) => i.id !== selected.id)?.id
            : undefined;
          // 거절한 문의로 뒤로 가지 않게 주소를 바꿔 끼운다
          void navigate({ search: { status, selected: next }, replace: true });
        }}
      />
    );
  }

  const listPane = (
    <div className="flex flex-col">
      <header className="flex flex-col gap-3.5 px-5 pt-8 pb-4 lg:px-4 lg:pt-5.5">
        <div>
          <h1 className="text-page-title font-bold">아트홀 문의</h1>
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
        <AdminEmptyState
          title={EMPTY_TEXT[status]}
          // 할 일이 끝났다는 체크와 설명은 접수에만 (승인·거절이 빈 것은 끝난 일이 아니다)
          hasCheck={status === 'open'}
          description={status === 'open' ? '손님이 문의하면 여기에 보여요' : undefined}
        />
      ) : (
        <>
          <InquiryList
            inquiries={list.data.inquiries}
            status={status}
            selectedId={selectedId}
            clock={clock}
          />
          {status === 'open' && (
            // PC는 첫 문의가 이미 열려 있어 폰에만
            <p className="px-5 pt-3 text-small text-ink-muted lg:hidden">
              문의를 열면 날짜·시간·금액이 채워진 승인 화면이 나와요
            </p>
          )}
        </>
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
        {/* 문의가 없을 때만 빈다 (있으면 첫 문의를 연다). 불러오는 중·실패는 detail()이 알린다 */}
        {selectedId || !list.data ? detail() : null}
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
