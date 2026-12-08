import { PolicyLayout } from '../features/legal/components/policy-layout';
import { RefundPolicy } from '../features/legal/components/refund-policy';
import { STUDIO_NAME } from '../features/floor-view/constants';
import { SiteFooter } from '../shared/components/site-footer';

/** 취소·환불 규정 (`/policy/refund`) */
export function PolicyRefundPage() {
  return (
    <>
      <PolicyLayout title="취소·환불 규정">
        <RefundPolicy />
      </PolicyLayout>
      <SiteFooter studioName={STUDIO_NAME} />
    </>
  );
}
