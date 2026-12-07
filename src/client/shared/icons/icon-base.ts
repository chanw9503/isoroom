import type { SVGProps } from 'react';

export type IconProps = SVGProps<SVGSVGElement>;

/** 우리 손그림 아이콘의 공통 틀: 16칸 격자, 선만, 글자색을 따라감. */
export const iconBase = {
  viewBox: '0 0 16 16',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.4,
  strokeLinejoin: 'round',
} as const;
