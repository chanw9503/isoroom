import { useId } from 'react';

import { PHOTO_CAPTION_MAX } from '@shared/constants/room-photos';

export type CaptionFieldProps = {
  value: string;
  onChange: (value: string) => void;
  /** 비웠을 때 화면 읽기 기능이 대신 읽는 말 ("피아노 1 사진 4") */
  fallback: string;
};

/** 사진 설명 칸 (선택). 화면 읽기 기능이 읽어 준다 */
export function CaptionField({ value, onChange, fallback }: CaptionFieldProps) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-small font-semibold text-ink-sub">
        사진 설명 (선택)
      </label>
      <input
        id={id}
        type="text"
        value={value}
        maxLength={PHOTO_CAPTION_MAX}
        placeholder="예) 창가 쪽 그랜드 피아노"
        aria-describedby={`${id}-hint`}
        onChange={(event) => onChange(event.target.value)}
        className="h-control rounded-lg border border-control-border bg-card px-3.5 text-body outline-none placeholder:text-ink-muted focus-visible:border-ink"
      />
      <p id={`${id}-hint`} className="text-caption text-ink-muted">
        화면 읽기 기능이 읽어 줘요. 비우면 "{fallback}"로 읽어요.
      </p>
    </div>
  );
}
