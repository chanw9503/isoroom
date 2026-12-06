import type { SVGProps } from 'react';

import { equipmentIcons, type EquipmentKind } from '../utils/equipment';

export type EquipmentIconsProps = { equipment: readonly string[] };

/** 방의 악기를 작은 아이콘으로. 글자는 방 버튼 이름이 읽어 주므로 아이콘은 숨긴다. */
export function EquipmentIcons({ equipment }: EquipmentIconsProps) {
  const icons = equipmentIcons(equipment);
  if (icons.length === 0) return null;
  return (
    <span aria-hidden className="flex flex-wrap items-center gap-1.5 text-ink-sub">
      {icons.map(({ kind, count }) => {
        const Icon = ICONS[kind];
        return (
          <span key={kind} className="inline-flex items-center gap-0.5">
            <Icon className="size-4" />
            {count > 1 && <span className="text-caption">×{count}</span>}
          </span>
        );
      })}
    </span>
  );
}

type IconProps = SVGProps<SVGSVGElement>;
const base = {
  viewBox: '0 0 16 16',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.4,
  strokeLinejoin: 'round',
} as const;

function UprightIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="2" y="2.5" width="12" height="11" rx="1" />
      <path d="M2 8.5h12M5 8.5v2.5M8 8.5v2.5M11 8.5v2.5" />
    </svg>
  );
}

function GrandIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M3 2.5h5c3 0 5 2 5 4.5 0 1.6-1 2.3-1 3.7V13.5H3z" />
      <path d="M3 10.5h9" />
    </svg>
  );
}

function StandIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M3 3h10l-1 5H4zM8 8v6M5.5 14h5" />
    </svg>
  );
}

function ConsoleIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="2" y="3" width="12" height="10" rx="1" />
      <path d="M5 5.5v5M8 5.5v5M11 5.5v5" />
      <path d="M4 8h2M7 6.5h2M10 9h2" strokeWidth="2" />
    </svg>
  );
}

const ICONS: Record<EquipmentKind, (props: IconProps) => React.JSX.Element> = {
  upright: UprightIcon,
  grand: GrandIcon,
  stand: StandIcon,
  console: ConsoleIcon,
};
