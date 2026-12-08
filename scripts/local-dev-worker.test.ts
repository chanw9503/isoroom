import { describe, expect, it } from 'vitest';

import { localDevWorkerConfig } from './local-dev-worker';

describe('로컬 개발 서버의 Worker 설정', () => {
  it('사장님 API와 로컬 메일함을 열고, .dev.vars의 인증 건너뛰기 값이 들어올 빈 자리를 둔다', () => {
    // 실행
    const result = localDevWorkerConfig({ vars: { STUDIO_ID: 'lien-musicstudio' } });

    // 확인: secrets.required가 있으면 Wrangler는 vars에 적힌 이름만 .dev.vars에서 읽는다
    expect(result.vars).toEqual({
      STUDIO_ID: 'lien-musicstudio',
      ADMIN_ENABLED: '1',
      MAIL_CHANNEL: 'local',
      ADMIN_AUTH_BYPASS: '',
    });
  });

  it('원래 설정의 다른 값은 그대로 둔다', () => {
    // 실행
    const result = localDevWorkerConfig({ vars: { STUDIO_ID: 'other' } });

    // 확인
    expect(result.vars).toMatchObject({ STUDIO_ID: 'other' });
  });
});
