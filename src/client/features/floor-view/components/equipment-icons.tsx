import type { IconProps } from '@client/shared/icons/icon-base';
import { GrandPianoIcon } from '@client/shared/icons/grand-piano-icon';
import { MixingConsoleIcon } from '@client/shared/icons/mixing-console-icon';
import { MusicStandIcon } from '@client/shared/icons/music-stand-icon';
import { UprightPianoIcon } from '@client/shared/icons/upright-piano-icon';

import { equipmentIcons, type EquipmentKind } from '../utils/equipment';

export type EquipmentIconsProps = { equipment: readonly string[] };

/** 방의 악기를 작은 아이콘으로. 글자는 방 버튼 이름이 읽어 주므로 아이콘은 숨긴다. */
export function EquipmentIcons({ equipment }: EquipmentIconsProps) {
  const icons = equipmentIcons(equipment);
  if (icons.length === 0) return null;
  return (
    <span aria-hidden className="flex flex-wrap items-center gap-1.5">
      {icons.map(({ kind, count }) => {
        const Icon = ICONS[kind];
        return (
          <span key={kind} className="inline-flex items-center gap-0.5">
            <Icon className="size-4 lg:size-5" />
            {count > 1 && <span className="text-caption">×{count}</span>}
          </span>
        );
      })}
    </span>
  );
}

const ICONS: Record<EquipmentKind, (props: IconProps) => React.JSX.Element> = {
  upright: UprightPianoIcon,
  grand: GrandPianoIcon,
  stand: MusicStandIcon,
  console: MixingConsoleIcon,
};
