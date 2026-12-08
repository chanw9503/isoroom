import { Plus } from 'lucide-react';
import type { ChangeEvent } from 'react';

import { cn } from '@client/shared/lib/cn';

export type PhotoPickerProps = {
  /** 칸에 적는 말 ("사진 올리기", "첫 사진 올리기") */
  label: string;
  onPick: (file: File) => void;
  className?: string;
};

/**
 * 점선 "사진 올리기" 칸. 누르면 폰의 사진 고르기(찍기·앨범)가 바로 열리고, 고르면 onPick.
 * 같은 사진을 다시 골라도 알 수 있게 고른 뒤 비운다.
 */
export function PhotoPicker({ label, onPick, className }: PhotoPickerProps) {
  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) onPick(file);
  }

  return (
    <label
      className={cn(
        'flex aspect-[4/3] cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-control-border text-sub font-semibold text-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink hover:bg-surface',
        className,
      )}
    >
      <Plus aria-hidden className="size-5" />
      {label}
      <input type="file" accept="image/*" className="sr-only" onChange={handleChange} />
    </label>
  );
}
