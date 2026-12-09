import { Link } from '@tanstack/react-router';
import { ReceiptText } from 'lucide-react';

import { StudioMark } from './studio-mark';

export type SiteHeaderProps = { studioName: string };

/** 손님 화면 맨 위 줄: 업체 로고와 이름 (누르면 층 지도) */
export function SiteHeader({ studioName }: SiteHeaderProps) {
  return (
    <header className="border-b border-rule">
      <div className="mx-auto flex h-13 max-w-md items-center gap-2 px-4 lg:max-w-6xl lg:px-10">
        <Link to="/" className="flex min-h-11 items-center gap-2">
          <StudioMark />
          <span className="text-section font-bold">{studioName}</span>
        </Link>
        <Link
          to="/my"
          className="ml-auto inline-flex h-control-dense items-center gap-1.5 rounded-full border border-control-border px-4 text-small font-semibold hover:bg-surface"
        >
          <ReceiptText aria-hidden className="size-4" />내 예약
        </Link>
      </div>
    </header>
  );
}
