import { iconBase, type IconProps } from './icon-base';

/** 음향 콘솔 */
export function MixingConsoleIcon(props: IconProps) {
  return (
    <svg {...iconBase} {...props}>
      <rect x="2" y="3" width="12" height="10" rx="1" />
      <path d="M5 5.5v5M8 5.5v5M11 5.5v5" />
      <path d="M4 8h2M7 6.5h2M10 9h2" strokeWidth="2" />
    </svg>
  );
}
