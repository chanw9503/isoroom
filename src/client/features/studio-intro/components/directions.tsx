import { KeyRound, MapPin } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@client/components/ui/button';

import { STUDIO_INFO } from '../studio-info';

type CopyState = 'idle' | 'copied' | 'failed';

const COPY_MESSAGE: Record<CopyState, string> = {
  idle: '',
  copied: '주소를 복사했어요',
  failed: '복사하지 못했어요. 주소를 길게 눌러 복사해 주세요',
};

/** 지도 아래: 주소, 역에서 오는 법, 출입 방법, 주소 복사 */
export function Directions() {
  const [copyState, setCopyState] = useState<CopyState>('idle');

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(STUDIO_INFO.address);
      setCopyState('copied');
    } catch {
      setCopyState('failed');
    }
  }

  return (
    <section aria-labelledby="directions-title" className="flex flex-col gap-3">
      <h2 id="directions-title" className="text-section font-bold">
        찾아오는 길
      </h2>
      <div className="flex gap-3">
        <MapPin aria-hidden className="mt-0.5 size-5 shrink-0 text-ink-muted" />
        <div>
          <p className="text-sub select-all">{STUDIO_INFO.address}</p>
          <p className="text-caption text-ink-muted">{STUDIO_INFO.wayFromStation}</p>
        </div>
      </div>
      <div className="flex gap-3">
        <KeyRound aria-hidden className="mt-0.5 size-5 shrink-0 text-ink-muted" />
        <div>
          <p className="text-sub">도어락으로 들어와요</p>
          <p className="text-caption text-ink-muted">비밀번호는 예약 확정 메일로 보내 드려요</p>
        </div>
      </div>
      <Button
        variant="outline"
        className="w-full lg:w-auto lg:self-start"
        onClick={() => void handleCopy()}
      >
        주소 복사
      </Button>
      <output aria-live="polite" className="text-caption text-ink-sub empty:hidden">
        {COPY_MESSAGE[copyState]}
      </output>
    </section>
  );
}
