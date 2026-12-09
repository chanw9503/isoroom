import { fileURLToPath } from 'node:url';

/** 저장소 뿌리 기준 절대 경로 */
export const fromRoot = (path: string) => fileURLToPath(new URL(`../${path}`, import.meta.url));

/** 코드의 경로 별칭. Vite 빌드·Vitest·랜딩 미리 그리기(ADR 42)가 같은 목록을 쓴다 */
export const pathAliases = {
  '@shared': fromRoot('src/shared'),
  '@worker': fromRoot('src/worker'),
  '@client': fromRoot('src/client'),
};
