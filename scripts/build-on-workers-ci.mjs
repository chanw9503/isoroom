/**
 * Cloudflare Workers Builds(WORKERS_CI=1)에서만, 설치가 끝나면 화면을 먼저 만든다.
 *
 * 왜: PR 미리보기 빌드(`npx wrangler preview`)가 대시보드의 Build command 없이 돌면
 * 만들어진 화면 폴더(dist)가 없어 "assets … missing the required directory"로 실패했다.
 * 설치 단계의 prepare에서 만들어 두면 대시보드 설정과 상관없이 미리보기가 올라간다.
 * 로컬과 GitHub Actions에서는 아무것도 하지 않는다.
 */
import { execFileSync } from 'node:child_process';

if (process.env.WORKERS_CI === '1') {
  execFileSync('pnpm', ['run', 'build'], { stdio: 'inherit' });
}
