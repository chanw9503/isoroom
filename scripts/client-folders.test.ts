import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** src/client 바로 아래에 둘 수 있는 폴더 (ADR 0034). 공용 코드는 shared/ 아래로 모은다. */
const CLIENT_FOLDERS = ['api', 'features', 'routes', 'shared', 'stores', 'styles', 'test', 'three'];

describe('src/client 폴더', () => {
  it('정해진 폴더만 있다 (옛 components·hooks·lib를 다시 만들지 않는다)', () => {
    // 준비
    const clientDir = join(import.meta.dirname, '..', 'src/client');

    // 실행
    const folders = readdirSync(clientDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name);

    // 확인
    expect(folders.filter((name) => !CLIENT_FOLDERS.includes(name))).toEqual([]);
  });
});
