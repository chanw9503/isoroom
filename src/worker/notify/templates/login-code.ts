import { POLICY } from '@shared/constants/policy-defaults';

import type { Mail } from '../mail';

/** 로그인 코드 메일. 코드는 6자리 숫자만 받으므로 HTML에 그대로 넣어도 된다 */
export function loginCodeMail(to: string, code: string): Mail {
  if (!/^\d{6}$/.test(code)) throw new Error('InvalidLoginCode');
  const lines = [
    `아이소룸 로그인 코드는 ${code} 이에요.`,
    `${POLICY.loginCodeMinutes}분 안에 예약하던 화면에 적어 주세요.`,
    '요청하지 않았다면 이 메일은 무시해 주세요.',
  ];
  return {
    template: 'login-code',
    to,
    subject: `[아이소룸] 로그인 코드 ${code}`,
    text: lines.join('\n'),
    html: `<p>${lines[0]}</p><p style="font-size:28px;font-weight:700;letter-spacing:4px">${code}</p><p>${lines[1]}</p><p style="color:#6e6b66">${lines[2]}</p>`,
  };
}
