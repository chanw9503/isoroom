import { iconBase, type IconProps } from './icon-base';

/** 업라이트 피아노 */
export function UprightPianoIcon(props: IconProps) {
  return (
    <svg {...iconBase} {...props}>
      <rect x="2" y="2.5" width="12" height="11" rx="1" />
      <path d="M2 8.5h12M5 8.5v2.5M8 8.5v2.5M11 8.5v2.5" />
    </svg>
  );
}
