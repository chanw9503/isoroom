import { Link } from '@tanstack/react-router';

import { buttonVariants } from '../shared/ui/button';

export function NotFoundPage() {
  return (
    <main className="mx-auto max-w-md p-6">
      <h1 className="text-xl font-bold">페이지를 찾을 수 없어요</h1>
      <p className="mt-2 text-muted-foreground">주소가 바뀌었거나 없는 페이지예요.</p>
      <Link to="/rooms" className={buttonVariants({ className: 'mt-6' })}>
        처음으로
      </Link>
    </main>
  );
}
