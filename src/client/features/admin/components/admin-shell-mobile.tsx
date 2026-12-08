import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';

import { ADMIN_NAV, type AdminNavCounts } from '../constants';
import { NavCount, NavCountLabel } from './nav-count';

export type AdminShellMobileProps = {
  /** 메뉴 옆 건수 (입금 대기 등) */
  counts?: AdminNavCounts;
  children: ReactNode;
};

const TAB_CLASS =
  'flex flex-1 flex-col items-center justify-center gap-0.5 text-caption font-medium text-ink-muted';

/** 폰 사장님 틀: 내용 + 아래 탭 4개. 배치만 한다. */
export function AdminShellMobile({ counts, children }: AdminShellMobileProps) {
  return (
    <div className="flex min-h-dvh flex-col">
      <div className="flex flex-1 flex-col pb-[calc(var(--spacing-admin-tab)+env(safe-area-inset-bottom))]">
        {children}
      </div>
      <nav
        aria-label="사장님 메뉴"
        className="fixed inset-x-0 bottom-0 z-(--z-bar) flex h-[calc(var(--spacing-admin-tab)+env(safe-area-inset-bottom))] border-t border-rule bg-card pb-[calc(12px+env(safe-area-inset-bottom))]"
      >
        {ADMIN_NAV.map(({ to, label, icon: Icon, matchesChildren }) => (
          <Link
            key={to}
            to={to}
            activeOptions={{ exact: !matchesChildren, includeSearch: false }}
            className={`${TAB_CLASS} data-[status=active]:font-bold data-[status=active]:text-ink`}
          >
            <span className="relative">
              <Icon aria-hidden className="size-6" />
              <NavCount count={counts?.[to]} className="absolute -top-1.5 -right-2.5" />
            </span>
            {label}
            <NavCountLabel count={counts?.[to]} />
          </Link>
        ))}
      </nav>
    </div>
  );
}
