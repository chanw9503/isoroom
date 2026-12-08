/**
 * 로컬 개발 서버(pnpm dev)에서만 Worker 설정에 더하는 값. 배포 설정(wrangler.jsonc)에는 넣지 않는다 (ADR 31).
 *
 * - ADMIN_ENABLED: 로컬 한 서버로 손님 화면과 사장님 화면을 함께 본다.
 * - MAIL_CHANNEL: 메일을 밖으로 보내지 않고 로컬 메일함(/api/dev/mails)에 둔다 (ADR 38).
 * - ADMIN_AUTH_BYPASS: 빈 자리. 값은 .dev.vars가 채운다. wrangler.jsonc에 secrets.required가 있으면
 *   Wrangler는 vars나 required에 적힌 이름만 .dev.vars에서 읽기 때문이다. 켜져도 localhost에서만 통한다.
 */
export function localDevWorkerConfig(config: { vars?: Record<string, unknown> }) {
  return {
    vars: { ...config.vars, ADMIN_ENABLED: '1', MAIL_CHANNEL: 'local', ADMIN_AUTH_BYPASS: '' },
  };
}
