import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const HOOK = join(import.meta.dirname, 'format-and-lint.mjs');
const PROJECT_DIR = join(import.meta.dirname, '..', '..');

let dir: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'isoroom-hook-'));
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

/** Claude Code가 파일을 고친 뒤 훅을 부르는 것처럼 실행한다. */
function runHook(filePath: string) {
  const input = JSON.stringify({
    hook_event_name: 'PostToolUse',
    tool_name: 'Edit',
    cwd: PROJECT_DIR,
    tool_input: { file_path: filePath },
  });
  return spawnSync('node', [HOOK], { input, cwd: PROJECT_DIR, encoding: 'utf8' });
}

describe('파일 수정 후 자동 정리 훅', () => {
  it('정리가 필요한 ts 파일을 받으면 형식을 맞춘다', () => {
    // 준비
    const file = join(dir, 'sample.ts');
    writeFileSync(file, 'export const a=1\n');

    // 실행
    const result = runHook(file);

    // 확인
    expect(result.status).toBe(0);
    expect(readFileSync(file, 'utf8')).toBe('export const a = 1;\n');
  });

  it('md 파일을 받으면 아무것도 하지 않고 성공한다', () => {
    // 준비
    const file = join(dir, 'note.md');
    writeFileSync(file, '| a |  b |\n|---|---|\n');

    // 실행
    const result = runHook(file);

    // 확인
    expect(result.status).toBe(0);
    expect(readFileSync(file, 'utf8')).toBe('| a |  b |\n|---|---|\n');
  });

  it('지워진 파일 경로를 받아도 실패하지 않는다', () => {
    // 실행
    const result = runHook(join(dir, 'deleted.ts'));

    // 확인
    expect(result.status).toBe(0);
  });

  it('고칠 수 없는 린트 오류가 남으면 종료 코드 2와 오류 내용을 준다', () => {
    // 준비
    const file = join(dir, 'broken.ts');
    writeFileSync(file, 'export const o = { a: 1, a: 2 };\n');

    // 실행
    const result = runHook(file);

    // 확인
    expect(result.status).toBe(2);
    expect(result.stderr).toContain('no-dupe-keys');
  });
});

describe('린트 대상에서 뺀 파일을 받으면', () => {
  it('shadcn 원본 파일도 오류 없이 넘어간다', () => {
    // 실행
    const result = runHook(join(PROJECT_DIR, 'src/client/components/ui/button.tsx'));

    // 확인
    expect(result.status).toBe(0);
  });
});
