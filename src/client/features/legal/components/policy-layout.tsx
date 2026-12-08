import { Link } from '@tanstack/react-router';
import { ChevronLeft } from 'lucide-react';
import type { ReactNode } from 'react';

import { SiteFooter } from '@client/shared/components/site-footer';
import { buttonVariants } from '@client/shared/ui/button';

export type PolicyLayoutProps = { title: string; studioName: string; children: ReactNode };

/** 정책 페이지 공통 틀: 뒤로 가기(첫 화면) + 제목 + 본문 + 사업자정보. 폰·PC 같은 한 단 */
export function PolicyLayout({ title, studioName, children }: PolicyLayoutProps) {
  return (
    <div className="flex min-h-dvh flex-col">
      <div className="mx-auto flex h-13 w-full max-w-[640px] items-center pl-1 lg:pl-3">
        <Link
          to="/"
          aria-label="첫 화면으로"
          className={buttonVariants({ variant: 'ghost', size: 'icon', className: 'text-ink' })}
        >
          <ChevronLeft aria-hidden className="size-5.5" />
        </Link>
      </div>
      <main className="mx-auto flex w-full max-w-[640px] flex-1 flex-col gap-6 px-5 pt-2 pb-12 lg:pt-6">
        <h1 className="text-page-title font-bold">{title}</h1>
        {children}
      </main>
      <SiteFooter studioName={studioName} />
    </div>
  );
}
