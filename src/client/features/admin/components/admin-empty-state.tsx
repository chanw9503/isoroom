import { Check } from 'lucide-react';
import type { ReactNode } from 'react';

export type AdminEmptyStateProps = {
  title: string;
  description?: string;
  /** 할 일이 끝났다는 체크 아이콘 (입금 대기·접수 문의가 비었을 때) */
  hasCheck?: boolean;
  /** 다음에 할 일 (링크·버튼) */
  action?: ReactNode;
};

/** 사장님 목록이 비었을 때 (시안 R5b): 체크 아이콘, 한 줄 제목, 설명, 다음에 할 일 */
export function AdminEmptyState({
  title,
  description,
  hasCheck = false,
  action,
}: AdminEmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-2 px-5 py-16 text-center lg:py-20">
      {hasCheck && (
        <span
          aria-hidden
          className="mb-1 flex size-14 items-center justify-center rounded-full bg-surface text-ink-sub"
        >
          <Check className="size-6" />
        </span>
      )}
      <p className="text-body font-bold">{title}</p>
      {description && <p className="text-small text-ink-sub">{description}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}
