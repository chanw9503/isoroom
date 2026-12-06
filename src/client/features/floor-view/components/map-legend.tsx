import { StatusBadge } from '@client/components/common/status-badge';

/** 지도 배지 설명 */
export function MapLegend() {
  return (
    <ul aria-label="배지 설명" className="flex flex-wrap items-center gap-1.5">
      <li>
        <StatusBadge status="free" />
      </li>
      <li>
        <StatusBadge status="held" />
      </li>
      <li>
        <StatusBadge status="booked" />
      </li>
    </ul>
  );
}
