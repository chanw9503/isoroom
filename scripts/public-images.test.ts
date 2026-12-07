import { existsSync, globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(import.meta.dirname, '..');

describe('public 사진', () => {
  it('화면 코드가 쓰는 사진 주소마다 public에 파일이 있다', () => {
    // 준비: 화면 코드에 문자열로 적은 사진 주소('/images/…')를 모두 모은다
    const paths = globSync('src/client/**/*.{ts,tsx}', { cwd: ROOT }).flatMap((file) =>
      [...readFileSync(join(ROOT, file), 'utf8').matchAll(/['"`](\/images\/[^'"`]+)['"`]/g)].map(
        ([, path]) => path ?? '',
      ),
    );

    // 확인 (주소 오타는 빌드·타입 검사가 못 잡고, 없는 주소는 index.html로 답해서 조용히 깨진다)
    expect(paths.length).toBeGreaterThan(0);
    expect(paths.filter((path) => !existsSync(join(ROOT, 'public', path)))).toEqual([]);
  });
});
