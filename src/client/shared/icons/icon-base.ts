import type { SVGProps } from 'react';

export type IconProps = SVGProps<SVGSVGElement>;

/** 우리 손그림 아이콘의 공통 틀: 16칸 격자, 선만, 글자색을 따라감. 기본은 장식(aria-hidden), 필요하면 props로 덮어쓴다. */
export const iconBase = {
  viewBox: '0 0 16 16',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.4,
  strokeLinejoin: 'round',
  'aria-hidden': true,
} as const;
