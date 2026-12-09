import { CircleAlert } from 'lucide-react';
import type { ReactNode } from 'react';

import { cn } from '../lib/cn';

/** 입력·요청 실패 안내 한 줄 (느낌표 + 빨간 글). 나타나면 화면 읽기 프로그램이 바로 읽는다 */
export function InlineAlert({
  id,
  className,
  children,
}: {
  id?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <p
      id={id}
      role="alert"
      className={cn('flex items-start gap-1.5 text-small font-medium text-danger', className)}
    >
      <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}
