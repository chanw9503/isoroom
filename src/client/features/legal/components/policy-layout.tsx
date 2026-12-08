import { Link } from '@tanstack/react-router';
import { ChevronLeft } from 'lucide-react';
import type { ReactNode } from 'react';

import { buttonVariants } from '@client/shared/ui/button';

export type PolicyLayoutProps = { title: string; children: ReactNode };

/** 정책 페이지 공통 틀: 뒤로 가기(첫 화면) + 제목 + 본문. 폰·PC 같은 한 단 */
export function PolicyLayout({ title, children }: PolicyLayoutProps) {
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
      <main className="mx-auto flex w-full max-w-[640px] flex-col gap-6 px-5 pt-2 pb-12 lg:pt-6">
        <h1 className="text-page-title font-bold">{title}</h1>
        {children}
      </main>
    </div>
  );
}
