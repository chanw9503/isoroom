import { PolicyLayout } from '../features/legal/components/policy-layout';
import { TermsOfService } from '../features/legal/components/terms-of-service';
import { STUDIO_NAME } from '../features/floor-view/constants';

/** 이용약관 (`/policy/terms`) */
export function PolicyTermsPage() {
  return (
    <PolicyLayout studioName={STUDIO_NAME} title="이용약관">
      <TermsOfService />
    </PolicyLayout>
  );
}
