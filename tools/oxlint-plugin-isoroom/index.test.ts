import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(import.meta.dirname, '..', '..');

/** 저장소 루트가 아닌 폴더에서 oxlint를 실행한다 (편집기·하위 폴더에서 연 경우). */
function lintFrom(cwd: string, file: string) {
  return spawnSync(
    'pnpm',
    ['exec', 'oxlint', '--no-ignore', '-c', join(ROOT, '.oxlintrc.json'), join(ROOT, file)],
    { cwd, encoding: 'utf8' },
  );
}

describe('우리 린트 규칙', () => {
  describe('하위 폴더에서 실행해도', () => {
    it('기능을 가져오는 공용 컴포넌트를 import-boundaries로 잡는다', () => {
      // 실행
      const result = lintFrom(
        join(ROOT, 'src/client'),
        'lint-fixtures/src/client/shared/components/imports-feature.ts',
      );

      // 확인
      expect(result.stdout).toContain('import-boundaries');
    });

    it('kst.ts의 시계 사용은 허용한다', () => {
      // 실행
      const result = lintFrom(join(ROOT, 'src/client'), 'lint-fixtures/src/shared/time/kst.ts');

      // 확인
      expect(result.stdout).not.toContain('no-raw-date');
    });
  });
});
