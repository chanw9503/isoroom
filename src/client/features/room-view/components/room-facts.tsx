import type { RoomSummary } from '@shared/schemas/room';

import { formatWon } from '@client/shared/lib/money';

export type RoomFactsProps = { room: RoomSummary };

/** 방 이름과 요금·인원·악기 한 줄 (시안 2-1) */
export function RoomFacts({ room }: RoomFactsProps) {
  const instruments = room.equipment.filter((item) => !item.startsWith('보면대'));
  return (
    <div className="flex flex-col gap-5 lg:gap-6">
      <h1 className="text-page-title font-bold lg:text-[28px] lg:leading-9">{room.name}</h1>
      <dl className="flex border-y border-rule py-4">
        <Fact label="시간당" value={formatWon(room.hourlyRate)} />
        <Fact label="인원" value={`최대 ${room.capacity}명`} />
        <Fact label="악기" value={instruments.length > 0 ? instruments.join(', ') : '없음'} />
      </dl>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-1 flex-col gap-1 border-rule px-1 not-first:border-l not-first:pl-4">
      <dt className="text-caption text-ink-muted">{label}</dt>
      <dd className="text-body font-semibold">{value}</dd>
    </div>
  );
}
