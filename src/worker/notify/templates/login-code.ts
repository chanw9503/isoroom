import { POLICY } from '@shared/constants/policy-defaults';

import type { Mail } from '../mail';

/** 로그인 코드 메일. 코드는 6자리 숫자만 받으므로 HTML에 그대로 넣어도 된다 */
export function loginCodeMail(to: string, code: string): Mail {
  if (!/^\d{6}$/.test(code)) throw new Error('InvalidLoginCode');
  const intro = `아이소룸 로그인 코드는 ${code} 이에요.`;
  const expiry = `${POLICY.loginCodeMinutes}분 안에 예약하던 화면에 적어 주세요.`;
  const ignore = '요청하지 않았다면 이 메일은 무시해 주세요.';
  return {
    template: 'login-code',
    to,
    subject: `[아이소룸] 로그인 코드 ${code}`,
    text: [intro, expiry, ignore].join('\n'),
    html: `<p>${intro}</p><p style="font-size:28px;font-weight:700;letter-spacing:4px">${code}</p><p>${expiry}</p><p style="color:#6e6b66">${ignore}</p>`,
  };
}
