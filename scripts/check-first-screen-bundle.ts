/**
 * 손님 첫 화면(층 지도) 묶음에 3D 코드(three)가 섞였는지 검사한다 (.claude/rules/tooling.md).
 * 사장님 화면 묶음(admin-*)도 같은 검사를 한다. `pnpm build` 뒤에 CI가 실행한다. 첫 화면이 바로 받는 JS = index.html의 진입 파일 + 미리 받는 파일.
 */
import { readdirSync, readFileSync } from 'node:fs';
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

/** 묶음 파일이 바로(정적으로) 가져오는 같은 폴더의 파일. `import("…")`로 따로 불러오는 것은 뺀다 */
function staticImportsOf(file: string, code: string): string[] {
  const dir = path.posix.dirname(file);
  const pattern = /(?:from|import)\s*"\.\/([^"]+\.js)"/g;
  return [...code.matchAll(pattern)].map((match) => path.posix.join(dir, match[1]!));
}

/** 사장님 화면 묶음: 이름이 admin-로 시작하는 파일과, 그 파일들이 바로 가져오는 파일 전부 */
export function adminFiles(files: readonly string[], readFile: (file: string) => string): string[] {
  const seen = new Set<string>();
  const queue = files.filter((file) => path.posix.basename(file).startsWith('admin-'));
  while (queue.length > 0) {
    const file = queue.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    queue.push(...staticImportsOf(file, readFile(file)));
  }
  return [...seen];
}

/** 사장님 화면 묶음 중 three 코드가 들어 있는 파일 (frontend-components.md: 사장님 화면은 3D를 받지 않는다) */
export function findThreeInAdmin(
  files: readonly string[],
  readFile: (file: string) => string,
): string[] {
  return adminFiles(files, readFile).filter((file) => THREE_MARKER.test(readFile(file)));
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

  const read = (file: string) => readFileSync(path.join(CLIENT_DIST, file), 'utf8');
  const assets = readdirSync(path.join(CLIENT_DIST, 'assets'))
    .filter((name) => name.endsWith('.js'))
    .map((name) => `assets/${name}`);
  const admin = adminFiles(assets, read);
  const adminThree = findThreeInAdmin(assets, read);
  if (admin.length === 0) {
    console.error('사장님 화면 JS(admin-*)를 찾지 못했습니다.');
    process.exit(1);
  }
  if (adminThree.length > 0) {
    console.error(`사장님 화면 묶음에 3D 코드가 섞였습니다: ${adminThree.join(', ')}`);
    process.exit(1);
  }
  console.log(`사장님 화면 JS ${admin.length}개에 3D 코드 없음`);
}
