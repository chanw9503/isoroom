import { unstable_readConfig } from 'wrangler';
import { describe, expect, it } from 'vitest';

/** 손님 Worker(기본)와 사장님 Worker(env.admin)의 설정 (ADR 31) */
const guest = unstable_readConfig({ config: 'wrangler.jsonc' });
const admin = unstable_readConfig({ config: 'wrangler.jsonc', env: 'admin' });

describe('Worker 설정', () => {
  it('손님 Worker는 관리자 API를 열지 않는다', () => {
    // 확인
    expect(guest.vars).not.toHaveProperty('ADMIN_ENABLED');
  });

  it('배포 설정에는 로컬 인증 건너뛰기 값이 어디에도 없다', () => {
    // 확인: 로컬 전용 값은 개발 서버(pnpm dev)에서만 자리를 둔다 (scripts/local-dev-worker.ts)
    expect(guest.vars).not.toHaveProperty('ADMIN_AUTH_BYPASS');
    expect(admin.vars).not.toHaveProperty('ADMIN_AUTH_BYPASS');
  });

  it('사장님 Worker는 이름이 isoroom-admin이고 관리자 API를 연다', () => {
    // 확인
    expect(admin.name).toBe('isoroom-admin');
    expect(admin.vars).toMatchObject({ ADMIN_ENABLED: '1', STUDIO_ID: guest.vars.STUDIO_ID });
  });

  it('사장님 Worker는 손님 Worker와 같은 운영 D1을 쓴다', () => {
    // 확인
    expect(admin.d1_databases).toEqual(guest.d1_databases);
  });

  it('정기 작업(만료 처리)은 손님 Worker만 돌린다', () => {
    // 확인
    expect(guest.triggers.crons).toEqual(['*/5 * * * *']);
    expect(admin.triggers.crons ?? []).toEqual([]);
  });
});
