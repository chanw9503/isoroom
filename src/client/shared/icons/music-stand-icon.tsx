import { iconBase, type IconProps } from './icon-base';

/** 보면대 */
export function MusicStandIcon(props: IconProps) {
  return (
    <svg {...iconBase} {...props}>
      <path d="M3 3h10l-1 5H4zM8 8v6M5.5 14h5" />
    </svg>
  );
}
