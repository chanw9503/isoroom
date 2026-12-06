import { Link } from '@tanstack/react-router';
import { Box } from 'lucide-react';

export type SiteHeaderProps = { studioName: string };

/** 손님 화면 맨 위 줄: 심볼과 업체 이름 (누르면 층 지도) */
export function SiteHeader({ studioName }: SiteHeaderProps) {
  return (
    <header className="border-b border-rule">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-2 pr-8 pl-10">
        <Link to="/" className="flex items-center gap-2">
          <Box aria-hidden className="size-5 text-oak" />
          <span className="text-section font-bold">{studioName}</span>
        </Link>
      </div>
    </header>
  );
}
