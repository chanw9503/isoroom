import { Banknote, Clock, MapPin } from 'lucide-react';

import { POLICY } from '@shared/constants/policy-defaults';

import { hourLabel } from '@client/lib/kst-format';

import hallPhoto from '../assets/hall.webp';
import practiceRoomPhoto from '../assets/practice-room.webp';
import { usePriceFrom } from '../hooks/use-price-from';
import { STUDIO_INFO } from '../studio-info';
import { wonLabel } from '../utils/won';

const PHOTOS = [
  { src: hallPhoto, alt: '그랜드 피아노와 보면대가 놓인 나무 벽 홀', width: 534, height: 425 },
  { src: practiceRoomPhoto, alt: '보면대와 의자, 거울이 있는 연습실', width: 480, height: 713 },
] as const;

const OPEN_HOURS_LABEL = `${hourLabel(POLICY.openHour)}~${hourLabel(POLICY.closeHour)}`;

/** 홈 맨 위 업체 소개: 사진, 이름, 한 줄 소개, 역 거리 · 영업시간 · 최저 가격 */
export type StudioIntroProps = { name: string };

export function StudioIntro({ name }: StudioIntroProps) {
  const price = usePriceFrom();

  return (
    <section aria-label="업체 소개" className="flex flex-col gap-3 lg:flex-row-reverse lg:gap-8">
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:w-[52%] lg:shrink-0 lg:px-0">
        {PHOTOS.map((photo, i) => (
          <img
            key={photo.src}
            src={photo.src}
            alt={photo.alt}
            width={photo.width}
            height={photo.height}
            fetchPriority={i === 0 ? 'high' : 'auto'}
            className="h-32 w-[62%] shrink-0 rounded-xl bg-surface object-cover lg:h-56 lg:w-auto lg:flex-1"
          />
        ))}
      </div>
      <div className="flex flex-col gap-3 lg:flex-1 lg:justify-center">
        <div>
          <h1 className="text-page-title font-bold">{name}</h1>
          <p className="text-sub text-ink-sub">{STUDIO_INFO.tagline}</p>
        </div>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-small">
          <Fact icon={<MapPin aria-hidden className="size-4" />} text={STUDIO_INFO.station} />
          <Fact icon={<Clock aria-hidden className="size-4" />} text={OPEN_HOURS_LABEL} />
          {price !== null && (
            <Fact
              icon={<Banknote aria-hidden className="size-4" />}
              text={`1시간 ${wonLabel(price)}부터`}
            />
          )}
        </ul>
      </div>
    </section>
  );
}

function Fact({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <li className="flex items-center gap-1.5">
      <span className="text-ink-muted">{icon}</span>
      <span>{text}</span>
    </li>
  );
}
