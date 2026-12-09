import type { MailBindings } from './notify/mail';

/**
 * 관리자 인증(Cloudflare Access) 설정. M4에서 사람이 등록하기 전까지 비어 있고, 비어 있으면 관리자 API는 전부 거절한다.
 * ADMIN_AUTH_BYPASS는 로컬 개발 전용 (.dev.vars). wrangler.jsonc에는 절대 넣지 않는다.
 */
export type AdminAuthBindings = {
  /** '1'이면 이 Worker가 관리자 API를 연다. 사장님 Worker(env.admin)에만 있다 (ADR 31) */
  ADMIN_ENABLED?: string;
  ACCESS_TEAM_DOMAIN?: string;
  ACCESS_AUD?: string;
  ADMIN_AUTH_BYPASS?: string;
};

/** 검색용 정식 주소 (예: https://lien.example.com). 도메인을 붙이면 wrangler.jsonc vars에 넣는다 (ADR 41) */
export type SiteBindings = { SITE_ORIGIN?: string };

export type AppEnv = {
  Bindings: Env & AdminAuthBindings & MailBindings & SiteBindings;
  Variables: {
    requestId: string;
    /** 관리자 인증(admin-auth)을 통과한 사장님 이메일. /api/admin/* 에서만 있다 (ownerEmailOf로 읽는다) */
    ownerEmail?: string;
    /** 손님 로그인(requireCustomer)을 통과한 손님 계정 (customerOf로 읽는다) */
    customer?: { id: string; email: string };
  };
};
