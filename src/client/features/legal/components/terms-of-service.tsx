import { BUSINESS_INFO } from '@client/shared/lib/business-info';

import { PolicySection } from './policy-section';

// 이용약관 초안 (ADR 38: 회원 로그인이 생기며 필요해짐). 법적 문구라 오픈 전에 전문가 확인을 받는다.

/** 이용약관: 회원·예약·금지 행위·책임을 짧은 항목으로 */
export function TermsOfService() {
  return (
    <>
      <p className="-mt-3 text-small text-ink-muted">시행일 {BUSINESS_INFO.policyEffectiveDate}</p>

      <PolicySection title="1. 이 약관은">
        <p>
          {BUSINESS_INFO.companyName}의 연습실 예약 사이트를 쓰는 방법과, 손님과 사업자가 서로 지킬
          일을 정해요.
        </p>
      </PolicySection>

      <PolicySection title="2. 회원 가입과 탈퇴">
        <p>
          이메일로 받은 코드를 적어 로그인하면 회원이 돼요. 비밀번호는 없고, 만 14세 이상만 가입할
          수 있어요.
        </p>
        <p>
          언제든 내 예약 화면에서 탈퇴할 수 있어요. 탈퇴하면 계정은 바로 지워지고, 이미 한 예약은
          개인정보 처리방침에 적은 기간 동안 남아요.
        </p>
      </PolicySection>

      <PolicySection title="3. 예약과 입금">
        <p>
          예약을 신청하면 입금 기한 안에 안내한 계좌로 입금해야 해요. 기한이 지나면 신청은 자동으로
          취소돼요.
        </p>
        <p>사업자가 입금을 확인하면 예약이 확정돼요. 취소와 환불은 취소·환불 규정을 따라요.</p>
      </PolicySection>

      <PolicySection title="4. 하면 안 되는 일">
        <ul className="list-disc pl-5">
          <li>다른 사람의 이메일이나 이름으로 예약하기</li>
          <li>쓸 생각 없이 시간을 잡아 두거나, 자동 프로그램으로 신청하기</li>
          <li>시설을 망가뜨리거나 다른 손님을 방해하기</li>
        </ul>
        <p>이런 일이 있으면 예약을 취소하거나 이용을 막을 수 있어요.</p>
      </PolicySection>

      <PolicySection title="5. 책임">
        <p>
          사이트를 고치거나 점검하는 동안에는 잠시 예약이 안 될 수 있어요. 사업자의 잘못으로 손해가
          생기면 법에 따라 책임져요.
        </p>
      </PolicySection>

      <PolicySection title="6. 문의와 바뀐 내용 알림">
        <p>
          {BUSINESS_INFO.phone} · {BUSINESS_INFO.email}로 문의할 수 있어요. 약관이 바뀌면 시행 7일
          전부터 이 페이지에 알려요.
        </p>
      </PolicySection>
    </>
  );
}
