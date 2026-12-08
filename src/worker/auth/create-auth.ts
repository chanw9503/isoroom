import { drizzleAdapter } from '@better-auth/drizzle-adapter';
import { POLICY } from '@shared/constants/policy-defaults';
import { betterAuth } from 'better-auth';
import { emailOTP } from 'better-auth/plugins';

import { getDb } from '../db/client';
import * as schema from '../db/schema';
import { sendMail } from '../notify/notifier';
import { loginCodeMail } from '../notify/templates/login-code';
import type { AppEnv } from '../env';

const SECONDS_PER_DAY = 24 * 60 * 60;

export type AuthOptions = {
  /** 요청을 받은 우리 주소 (https://…). 쿠키·Origin 확인의 기준 */
  origin: string;
  requestId: string;
  /** 응답 뒤에 메일을 마저 보내는 함수 (Workers ctx.waitUntil). 없으면(테스트) 기다렸다 보낸다 */
  waitUntil?: (promise: Promise<unknown>) => void;
};

/**
 * 손님 로그인 (Better Auth, 이메일 6자리 코드, ADR 38). 요청마다 env로 만든다.
 * - 비밀번호 로그인은 켜지 않는다. 처음 온 이메일은 코드를 맞게 적을 때 계정이 생긴다.
 * - 코드는 해시로 저장하고, 5분·한 번·3번까지. 같은 곳(IP)에서 1분에 코드 받기 10번, 적기 9번 (D1에 셈).
 *   같은 이메일로 받기 1분 3번은 routes/auth.ts가 따로 센다.
 * - Better Auth 로그는 끈다 (절대 규칙 7). 세션에 IP·브라우저 정보를 남기지 않는다.
 */
export function createAuth(env: AppEnv['Bindings'], { origin, requestId, waitUntil }: AuthOptions) {
  return betterAuth({
    appName: '아이소룸',
    baseURL: origin,
    basePath: '/api/auth',
    secret: env.BETTER_AUTH_SECRET,
    trustedOrigins: [origin],
    database: drizzleAdapter(getDb(env), { provider: 'sqlite', usePlural: true, schema }),
    emailAndPassword: { enabled: false },
    session: {
      expiresIn: POLICY.sessionDays * SECONDS_PER_DAY,
      updateAge: SECONDS_PER_DAY,
    },
    rateLimit: {
      enabled: true,
      storage: 'database',
      // 코드 적기는 받기보다 넉넉히 (틀리면 다시 적으니까). 코드마다 3번까지는 따로 막는다
      customRules: { '/sign-in/email-otp': { window: 60, max: POLICY.loginCodeAttempts * 3 } },
    },
    advanced: {
      cookiePrefix: 'isoroom',
      ipAddress: { ipAddressHeaders: ['cf-connecting-ip'] },
    },
    logger: { disabled: true },
    databaseHooks: {
      session: {
        create: {
          // IP·브라우저 정보는 저장하지 않는다 (ADR 38)
          before: async (session) => ({ data: { ...session, ipAddress: null, userAgent: null } }),
        },
      },
    },
    plugins: [
      emailOTP({
        otpLength: 6,
        expiresIn: POLICY.loginCodeMinutes * 60,
        allowedAttempts: POLICY.loginCodeAttempts,
        storeOTP: 'hashed',
        rateLimit: { window: 60, max: POLICY.loginCodeRequestsPerIpPerMinute },
        async sendVerificationOTP({ email, otp }) {
          const sending = sendMail(env, loginCodeMail(email, otp), { requestId });
          if (waitUntil) waitUntil(sending);
          else await sending;
        },
      }),
    ],
  });
}

export type Auth = ReturnType<typeof createAuth>;
