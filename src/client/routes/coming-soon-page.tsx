import { Link, useRouter } from '@tanstack/react-router';

import { buttonVariants } from '../components/ui/button';

export type ComingSoonPageProps = { title: string };

/** 다음 PR에서 채울 화면 자리 (예약자 정보: M2-2, 아트홀 문의: M2-3) */
export function ComingSoonPage({ title }: ComingSoonPageProps) {
  const router = useRouter();
  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 p-6">
      <h1 className="text-page-title font-bold">{title}</h1>
      <p className="text-sub text-ink-sub">곧 이어서 만들고 있어요.</p>
      <button
        type="button"
        onClick={() => router.history.back()}
        className={buttonVariants({ variant: 'outline', className: 'self-start' })}
      >
        시간 고르기로 돌아가기
      </button>
      <Link to="/" className="text-sub text-ink-sub underline underline-offset-4">
        층 지도로 가기
      </Link>
    </main>
  );
}
