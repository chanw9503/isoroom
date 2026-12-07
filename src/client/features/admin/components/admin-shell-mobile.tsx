import { Link } from '@tanstack/react-router';
import { Fragment, type ReactNode } from 'react';

import { ADMIN_NAV, QUICK_ENTRY_NAV, type AdminNavCounts } from '../constants';
import { NavCount, NavCountLabel } from './nav-count';

export type AdminShellMobileProps = {
  /** 메뉴 옆 건수 (입금 대기 등) */
  counts?: AdminNavCounts;
  /** 메뉴의 "빠른 입력"을 눌렀을 때 (화면을 옮기지 않고 창을 연다) */
  onQuickEntry: () => void;
  children: ReactNode;
};

/** 빠른 입력 버튼이 들어가는 자리 (예약 · 입금 대기 · 빠른 입력 · 아트홀) */
const QUICK_ENTRY_INDEX = 2;
const TAB_CLASS =
  'flex flex-1 flex-col items-center justify-center gap-0.5 text-caption font-medium text-ink-muted';

/** 폰 사장님 틀: 내용 + 아래 탭 4개. 배치만 한다. */
export function AdminShellMobile({ counts, onQuickEntry, children }: AdminShellMobileProps) {
  return (
    <div className="flex min-h-dvh flex-col">
      <div className="flex flex-1 flex-col pb-[calc(74px+env(safe-area-inset-bottom))]">
        {children}
      </div>
      <nav
        aria-label="사장님 메뉴"
        className="fixed inset-x-0 bottom-0 z-(--z-bar) flex h-[calc(74px+env(safe-area-inset-bottom))] border-t border-rule bg-card pb-[calc(12px+env(safe-area-inset-bottom))]"
      >
        {ADMIN_NAV.map(({ to, label, icon: Icon }, index) => (
          <Fragment key={to}>
            {index === QUICK_ENTRY_INDEX && (
              <button type="button" onClick={onQuickEntry} className={TAB_CLASS}>
                <QUICK_ENTRY_NAV.icon aria-hidden className="size-6" />
                {QUICK_ENTRY_NAV.label}
              </button>
            )}
            <Link
              to={to}
              activeOptions={{ exact: true, includeSearch: false }}
              className={`${TAB_CLASS} data-[status=active]:font-bold data-[status=active]:text-ink`}
            >
              <span className="relative">
                <Icon aria-hidden className="size-6" />
                <NavCount count={counts?.[to]} className="absolute -top-1.5 -right-2.5" />
              </span>
              {label}
              <NavCountLabel count={counts?.[to]} />
            </Link>
          </Fragment>
        ))}
      </nav>
    </div>
  );
}
