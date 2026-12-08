import { api, parseResponse } from '@client/api/api-client';

// 손님 로그인 (Better Auth, ADR 38). 서버가 열어 둔 세 주소만 부른다.
// 이 주소들은 서버 타입(hc)에 길이 없어 fetch로 부르고, 실패는 parseResponse가 ApiError로 바꾼다.

const SEND_CODE = '/api/auth/email-otp/send-verification-otp';
const SIGN_IN = '/api/auth/sign-in/email-otp';
const SIGN_OUT = '/api/auth/sign-out';

function postJson(path: string, body: unknown, headers: Record<string, string> = {}) {
  return fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
}

/** 메일로 로그인 코드를 보낸다. 봇 검사 토큰은 머리글로 */
export function sendLoginCode(email: string, turnstileToken: string) {
  return parseResponse<unknown>(
    postJson(SEND_CODE, { email, type: 'sign-in' }, { 'X-Turnstile-Token': turnstileToken }),
  );
}

/** 코드가 맞으면 서버가 로그인 쿠키를 심는다 */
export function verifyLoginCode(email: string, otp: string) {
  return parseResponse<unknown>(postJson(SIGN_IN, { email, otp }));
}

export function signOut() {
  return parseResponse<unknown>(postJson(SIGN_OUT, {}));
}

/** 회원 탈퇴: 계정과 로그인 정보를 지운다. 이미 한 예약은 남는다 (ADR 38) */
export function deleteAccount() {
  return parseResponse<void>(api.api.me.$delete());
}
