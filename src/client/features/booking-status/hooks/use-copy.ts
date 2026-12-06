import { useEffect, useRef, useState } from 'react';

export type CopyStatus = 'idle' | 'copied' | 'blocked';

const SHOW_COPIED_MS = 2000;

/**
 * 글자 복사. 인앱 브라우저처럼 복사가 막히면 그 글자를 선택해 두고 'blocked'를 알린다
 * (손님이 길게 눌러 복사할 수 있게).
 */
export function useCopy() {
  const [status, setStatus] = useState<CopyStatus>('idle');
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy(value: string, target: HTMLElement | null) {
    clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(value);
      setStatus('copied');
      timer.current = setTimeout(() => setStatus('idle'), SHOW_COPIED_MS);
    } catch {
      if (target) selectText(target);
      setStatus('blocked');
    }
  }

  return { status, copy };
}

function selectText(target: HTMLElement) {
  const selection = window.getSelection();
  if (!selection) return;
  const range = document.createRange();
  range.selectNodeContents(target);
  selection.removeAllRanges();
  selection.addRange(range);
}
