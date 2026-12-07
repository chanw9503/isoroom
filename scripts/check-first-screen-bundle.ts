/**
 * 손님 첫 화면(층 지도) 묶음에 3D 코드(three)가 섞였는지 검사한다 (.claude/rules/tooling.md).
 * `pnpm build` 뒤에 CI가 실행한다. 첫 화면이 바로 받는 JS = index.html의 진입 파일 + 미리 받는 파일.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

const CLIENT_DIST = 'dist/client';
/** three 안의 경고 문구. 줄여서 묶어도 글자는 남는다 */
const THREE_MARKER = /THREE\.WebGLRenderer/;

/** 첫 화면이 바로 받는 JS 파일 (dist/client 기준 경로) */
export function firstScreenFiles(indexHtml: string): string[] {
  const files: string[] = [];
  const pattern = /<(?:script[^>]*\ssrc|link[^>]*rel="modulepreload"[^>]*\shref)="\/?([^"]+\.js)"/g;
  for (const match of indexHtml.matchAll(pattern)) files.push(match[1]!);
  return files;
}

/** 첫 화면 JS 중 three 코드가 들어 있는 파일 */
export function findThreeInFirstScreen(
  indexHtml: string,
  readFile: (file: string) => string,
): string[] {
  return firstScreenFiles(indexHtml).filter((file) => THREE_MARKER.test(readFile(file)));
}

if (import.meta.main) {
  const indexHtml = readFileSync(path.join(CLIENT_DIST, 'index.html'), 'utf8');
  const files = firstScreenFiles(indexHtml);
  const found = findThreeInFirstScreen(indexHtml, (file) =>
    readFileSync(path.join(CLIENT_DIST, file), 'utf8'),
  );
  if (files.length === 0) {
    console.error('첫 화면 JS를 찾지 못했습니다. dist/client/index.html을 확인하세요.');
    process.exit(1);
  }
  if (found.length > 0) {
    console.error(`첫 화면 묶음에 3D 코드가 섞였습니다: ${found.join(', ')}`);
    process.exit(1);
  }
  console.log(`첫 화면 JS ${files.length}개에 3D 코드 없음`);
}
