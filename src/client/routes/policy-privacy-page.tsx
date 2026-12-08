import { PolicyLayout } from '../features/legal/components/policy-layout';
import { PrivacyPolicy } from '../features/legal/components/privacy-policy';
import { STUDIO_NAME } from '../features/floor-view/constants';

/** 개인정보 처리방침 (`/policy/privacy`) */
export function PolicyPrivacyPage() {
  return (
    <PolicyLayout studioName={STUDIO_NAME} title="개인정보 처리방침">
      <PrivacyPolicy />
    </PolicyLayout>
  );
}
