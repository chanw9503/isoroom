import { ImageIcon } from 'lucide-react';

import { cn } from '@client/shared/lib/cn';

export type PhotoPlaceholderProps = { className?: string };

/** 방 사진 자리. 실제 사진(R2)이 오면 넘겨 보기로 바꾼다. M3부터는 사진 | 3D 탭. */
export function PhotoPlaceholder({ className }: PhotoPlaceholderProps) {
  return (
    <figure
      className={cn(
        'm-0 flex flex-col items-center justify-center gap-2 bg-surface text-ink-muted',
        className,
      )}
    >
      <ImageIcon aria-hidden className="size-7" />
      <figcaption className="text-sub font-semibold text-ink-sub">방 사진 준비 중</figcaption>
    </figure>
  );
}
