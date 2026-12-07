import { iconBase, type IconProps } from './icon-base';

/** 그랜드 피아노 */
export function GrandPianoIcon(props: IconProps) {
  return (
    <svg {...iconBase} {...props}>
      <path d="M3 2.5h5c3 0 5 2 5 4.5 0 1.6-1 2.3-1 3.7V13.5H3z" />
      <path d="M3 10.5h9" />
    </svg>
  );
}
