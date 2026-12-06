#!/usr/bin/env node
// Claude Code Stop 훅: 일을 마치기 전에 바뀐 파일과 관련된 테스트를 돌린다.
// 실패하면 종료 코드 2로 Claude가 멈추지 않고 고치게 한다.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

let input = {};
try {
  input = JSON.parse(readFileSync(0, 'utf8'));
} catch {
  // 입력이 없어도 테스트는 돌린다
}

// 이미 이 훅 때문에 이어서 일하는 중이면 다시 막지 않는다 (무한 반복 방지)
if (input.stop_hook_active) process.exit(0);

const result = spawnSync('pnpm', ['exec', 'vitest', 'run', '--changed', '--reporter=dot'], {
  cwd: input.cwd ?? process.cwd(),
  encoding: 'utf8',
});

if (result.status !== 0) {
  const output = `${result.stdout}${result.stderr}`.split('\n').slice(-40).join('\n');
  process.stderr.write(`바뀐 부분의 테스트가 실패했습니다. 고친 뒤 마무리해 주세요:\n${output}`);
  process.exit(2);
}
