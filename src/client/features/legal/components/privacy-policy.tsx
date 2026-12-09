import type { ReactNode } from 'react';

import { BUSINESS_INFO, RETENTION_PERIOD } from '@client/shared/lib/business-info';

import { PolicySection } from './policy-section';

// 개인정보 처리방침 초안. 개인정보보호위원회 작성지침의 항목 순서를 따른다.
// 법적 문구라 오픈 전에 전문가 확인을 받는다 (계획: 2026-12-08-legal-notice).

const SECTIONS = [
  '모으는 정보와 이유',
  '보관 기간과 파기',
  '다른 곳에 주는 경우',
  '처리를 맡기는 곳',
  '해외로 옮기는 경우',
  '손님의 권리와 요청 방법',
  '만 14세 미만',
  '안전하게 지키는 방법',
  '개인정보 보호책임자',
  '바뀐 내용 알림',
] as const;

/** 목차와 본문 소제목에 같이 쓰는 "1. 모으는 정보와 이유" (n은 1부터) */
function heading(n: number) {
  return `${n}. ${SECTIONS[n - 1]}`;
}

/** n번째 항목: 목차 링크가 가리키는 id와 소제목을 번호 하나로 만든다 */
function Section({ n, children }: { n: number; children: ReactNode }) {
  return (
    <PolicySection id={`privacy-${n}`} title={heading(n)}>
      {children}
    </PolicySection>
  );
}

/** 개인정보 처리방침: 목차 → 항목별 본문 */
export function PrivacyPolicy() {
  return (
    <>
      <p className="-mt-3 text-small text-ink-muted">시행일 {BUSINESS_INFO.policyEffectiveDate}</p>
      <nav aria-label="목차">
        <ol className="flex flex-col border-t border-rule text-sub">
          {SECTIONS.map((title, i) => (
            <li key={title} className="border-b border-rule">
              <a
                href={`#privacy-${i + 1}`}
                className="flex min-h-11 items-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
              >
                {heading(i + 1)}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <Section n={1}>
        <p>
          예약할 때 이름(입금자명), 휴대폰 번호, 이메일, 인원을 받아요. 아트홀 문의는 이용 목적과
          필요한 장비도 받아요.
        </p>
        <p>
          예약 확인, 입금 안내와 확인, 출입 안내, 같은 번호로 입금 대기를 한 건만 두는 데에만 써요.
        </p>
        <p>
          로그인하면 이메일을 받아 회원으로 저장해요. 로그인, 내 예약 보기, 예약 안내에 써요.
          비밀번호는 받지 않아요.
        </p>
        <p>
          로그인 코드를 너무 자주 받지 못하게 접속 주소(IP)를 짧게 세어 두고, 1분이 지나면 다시
          세요.
        </p>
        <p>
          봇이 아닌지 확인하려고 Cloudflare Turnstile이 접속 정보를 잠깐 봐요. 서버 기록에는
          이름·연락처·이메일을 남기지 않아요.
        </p>
      </Section>

      <Section n={2}>
        <p>이용일로부터 {RETENTION_PERIOD}이 지나면 지워요.</p>
        <p>회원 정보는 탈퇴할 때까지 두고, 탈퇴하면 바로 지워요.</p>
        <p>
          다만 전자상거래법이 정한 기록은 그 기간 동안 따로 보관해요: 계약·취소 기록과 대금 결제
          기록 5년, 소비자 불만·분쟁 처리 기록 3년.
        </p>
      </Section>

      <Section n={3}>
        <p>손님의 개인정보를 다른 곳에 주지 않아요. 법에 따른 요청이 있을 때만 예외예요.</p>
      </Section>

      <Section n={4}>
        <ul className="list-disc pl-5">
          <li>Cloudflare: 사이트 운영, 예약 장부 보관, 봇 확인</li>
          <li>Resend: 로그인 코드와 예약 안내 메일 보내기</li>
        </ul>
      </Section>

      <Section n={5}>
        <p>위 두 곳의 서버가 미국 등 해외에 있어, 예약할 때 인터넷으로 옮겨져 보관돼요.</p>
        <ul className="list-disc pl-5">
          <li>Cloudflare, Inc. (미국): 예약 정보 전체, 보관 기간 동안</li>
          <li>Resend, Inc. (미국): 이름과 이메일, 메일을 보내는 동안</li>
        </ul>
        <p>옮기기를 원하지 않으면 예약하지 않거나 전화로 예약해 주세요.</p>
      </Section>

      <Section n={6}>
        <p>
          내 정보를 보거나 고치거나 지워 달라고, 또는 쓰지 말아 달라고 언제든 요청할 수 있어요.{' '}
          {BUSINESS_INFO.phone} · {BUSINESS_INFO.email}로 알려 주시면 바로 처리해요.
        </p>
      </Section>

      <Section n={7}>
        <p>만 14세 미만은 예약할 수 없어요.</p>
      </Section>

      <Section n={8}>
        <p>
          예약 장부는 사장님만 이메일 인증으로 볼 수 있어요. 모든 연결은 암호화(HTTPS)하고, 예약
          확인 링크의 비밀 값은 원래 값을 알 수 없게 바꿔서만 저장해요.
        </p>
      </Section>

      <Section n={9}>
        <p>
          {BUSINESS_INFO.privacyOfficer} · {BUSINESS_INFO.phone} · {BUSINESS_INFO.email}
        </p>
        <p>
          해결이 어려우면 개인정보침해 신고센터(국번 없이 118)나 개인정보
          분쟁조정위원회(1833-6972)에 문의할 수 있어요.
        </p>
      </Section>

      <Section n={10}>
        <p>내용이 바뀌면 시행 7일 전부터 이 페이지에 알려요.</p>
      </Section>
    </>
  );
}
