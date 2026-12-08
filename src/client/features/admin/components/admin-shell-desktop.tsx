import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';

import { ADMIN_NAV, type AdminNavCounts } from '../constants';
import { NavCount, NavCountLabel } from './nav-count';

export type AdminShellDesktopProps = {
  studioName: string;
  email: string;
  /** 메뉴 옆 건수 (입금 대기 등) */
  counts?: AdminNavCounts;
  children: ReactNode;
};

const ITEM_CLASS =
  'flex h-touch-min items-center gap-2.5 rounded-md px-3 text-sub font-medium text-ink hover:bg-surface';

/** PC 사장님 틀: 왼쪽 메뉴 + 내용. 내용은 넓은 화면에서도 1280px까지만 쓰고 메뉴 쪽에 붙인다. 배치만 한다. */
export function AdminShellDesktop({ studioName, email, counts, children }: AdminShellDesktopProps) {
  return (
    <div className="flex min-h-dvh">
      <nav
        aria-label="사장님 메뉴"
        className="sticky top-0 flex h-dvh w-58 shrink-0 flex-col gap-1 border-r border-rule px-3.5 py-6"
      >
        <div className="px-3 pb-4.5">
          <div className="text-section font-bold">{studioName}</div>
          <div className="text-caption text-ink-muted">사장님 화면</div>
        </div>
        {ADMIN_NAV.map(({ to, longLabel, icon: Icon, matchesChildren }) => (
          <Link
            key={to}
            to={to}
            activeOptions={{ exact: !matchesChildren, includeSearch: false }}
            className={`${ITEM_CLASS} data-[status=active]:bg-surface data-[status=active]:font-bold`}
          >
            <Icon aria-hidden className="size-5" />
            <span className="flex-1">
              {longLabel}
              <NavCountLabel count={counts?.[to]} />
            </span>
            <NavCount count={counts?.[to]} />
          </Link>
        ))}
        <div className="mt-auto truncate px-3 text-caption text-ink-muted">{email}</div>
      </nav>
      <div className="flex min-w-0 flex-1">
        <div className="flex w-full max-w-7xl min-w-0">{children}</div>
      </div>
    </div>
  );
}
