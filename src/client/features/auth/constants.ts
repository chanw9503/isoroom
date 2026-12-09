import { POLICY } from '@shared/constants/policy-defaults';
import { minutes } from '@shared/time/kst';

/** 메일로 보내는 로그인 코드 자리수 */
export const LOGIN_CODE_LENGTH = 6;
/** 코드를 쓸 수 있는 시간 */
export const LOGIN_CODE_TTL_MS = minutes(POLICY.loginCodeMinutes);
/** 한 코드로 틀릴 수 있는 횟수. 다 쓰면 서버가 코드를 버린다 */
export const LOGIN_CODE_ATTEMPTS = POLICY.loginCodeAttempts;
/** 다시 받기를 누를 수 있게 되기까지 */
export const RESEND_AFTER_MS = 30_000;
/** 남은 시간이 이만큼이면 화면 읽기 프로그램에 한 번 알린다 */
export const LAST_MINUTE_MS = minutes(1);

/** 로그인하는 자리. 문구가 달라진다 */
export type LoginPurpose = '예약' | '문의' | '내 예약';

const NO_PASSWORD = '이메일로 받은 코드만 적으면 돼요. 비밀번호는 없어요.';

/** 자리마다 로그인 제목·설명과 로그인 뒤 한 줄 */
export const LOGIN_COPY: Record<
  LoginPurpose,
  { title: string; description: string; signedIn: (email: string) => string }
> = {
  예약: {
    title: '이메일로 시작하고 예약을 이어 가요',
    description: NO_PASSWORD,
    signedIn: (email) => `${email} 으로 예약해요`,
  },
  문의: {
    title: '이메일로 시작하고 문의를 이어 가요',
    description: NO_PASSWORD,
    signedIn: (email) => `${email} 으로 문의해요`,
  },
  '내 예약': {
    title: '내 예약',
    description: '이메일로 로그인하면 이 계정으로 한 예약을 어느 기기에서든 볼 수 있어요.',
    signedIn: (email) => `${email} 으로 로그인했어요`,
  },
};
