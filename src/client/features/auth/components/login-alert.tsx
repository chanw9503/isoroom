import { CircleAlert } from 'lucide-react';
import type { ReactNode } from 'react';

/** 로그인 단계의 실패 안내. 나타나면 화면 읽기 프로그램이 바로 읽는다 */
export function LoginAlert({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p id={id} role="alert" className="flex items-start gap-1.5 text-small font-medium text-danger">
      <CircleAlert aria-hidden className="mt-0.5 size-4" />
      <span>{children}</span>
    </p>
  );
}
