import { StatusBadge } from '@client/shared/components/status-badge';

/** 지도 배지 설명 */
export function MapLegend() {
  return (
    <ul aria-label="배지 설명" className="flex flex-wrap items-center gap-1.5">
      <li>
        <StatusBadge status="free" className="lg:h-6 lg:px-2 lg:text-caption" />
      </li>
      <li>
        <StatusBadge status="held" className="lg:h-6 lg:px-2 lg:text-caption" />
      </li>
      <li>
        <StatusBadge status="booked" className="lg:h-6 lg:px-2 lg:text-caption" />
      </li>
    </ul>
  );
}
