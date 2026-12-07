import { cn } from '@client/shared/lib/cn';

export type RoomSceneProps = { className?: string };

const SPOT_POSITIONS = ['left-[18%]', 'left-[40%]', 'left-[62%]', 'left-[84%]'] as const;

/**
 * 방 사진이 없을 때 대신 쓰는 방 그림 (ADR 28): 오크 살 벽, 조명 레일, 가운데 빛, 검은 그랜드 피아노.
 * 장식이라 화면 읽기 프로그램에는 숨긴다. 색은 그림 전용 토큰만 쓴다.
 */
export function RoomScene({ className }: RoomSceneProps) {
  return (
    <div
      aria-hidden
      className={cn(
        'absolute inset-0 overflow-hidden bg-[repeating-linear-gradient(90deg,var(--color-scene-slat)_0px,var(--color-scene-slat)_5px,var(--color-scene-slat-gap)_5px,var(--color-scene-slat-gap)_6px)]',
        className,
      )}
    >
      <div className="absolute top-0 bottom-7.5 left-1/2 w-30 -translate-x-1/2 bg-[linear-gradient(90deg,transparent,color-mix(in_srgb,var(--color-glow)_45%,white)_50%,transparent)] opacity-90 blur-md" />
      <div className="absolute inset-x-0 top-0 h-3.5 bg-scene-ceiling" />
      <div className="absolute inset-x-[8%] top-5 h-0.5 bg-scene-track" />
      {SPOT_POSITIONS.map((position) => (
        <div
          key={position}
          className={cn('absolute top-5 h-2.5 w-1.25 rounded-[1px] bg-scene-track', position)}
        />
      ))}
      <div className="absolute inset-x-0 bottom-0 h-7.5 bg-scene-floor" />
      <div className="absolute bottom-5 left-[46%] text-ink">
        <Bench />
      </div>
      <div className="absolute bottom-3.5 left-[56%] text-ink">
        <GrandPiano />
      </div>
      <div className="absolute right-[3%] bottom-3.5 text-ink">
        <MusicStand />
      </div>
    </div>
  );
}

function GrandPiano() {
  return (
    <svg width="150" height="82" viewBox="0 0 150 82" fill="currentColor">
      <path d="M12 32 L96 32 C110 32 116 26 126 26 C136 26 140 33 140 40 L140 49 L12 49 Z" />
      <path d="M14 32 L60 6 L64 8 L22 32 Z" />
      <rect x="2" y="40" width="12" height="7" rx="1" />
      <rect x="13" y="49" width="5" height="27" />
      <rect x="128" y="49" width="5" height="27" />
      <rect x="66" y="49" width="4" height="20" />
      <rect x="61" y="69" width="14" height="3" rx="1" />
    </svg>
  );
}

function Bench() {
  return (
    <svg width="34" height="40" viewBox="0 0 34 40" fill="currentColor">
      <rect x="1" y="6" width="32" height="8" rx="2" />
      <rect x="4" y="14" width="3" height="24" />
      <rect x="27" y="14" width="3" height="24" />
    </svg>
  );
}

function MusicStand() {
  return (
    <svg width="30" height="78" viewBox="0 0 30 78">
      <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <path d="M15 22 V74" />
        <path d="M5 76 L15 70 L25 76" />
      </g>
      <path d="M3 6 L27 2 L28 18 L4 22 Z" fill="currentColor" />
    </svg>
  );
}
