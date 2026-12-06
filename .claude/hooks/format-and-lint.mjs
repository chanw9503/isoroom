#!/usr/bin/env node
// Claude Code PostToolUse 훅: AI가 파일을 고치면 바로 형식을 맞추고 린트한다.
// 고칠 수 없는 린트 오류가 남으면 종료 코드 2로 Claude에게 오류 내용을 돌려준다.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { extname } from 'node:path';

const FORMAT_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.mjs', '.json', '.jsonc', '.css']);
const LINT_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.mjs']);

function readInput() {
  try {
    return JSON.parse(readFileSync(0, 'utf8'));
  } catch {
    return {};
  }
}

const input = readInput();
const filePath = input?.tool_input?.file_path;
// 세션 폴더(input.cwd)는 cd를 따라 바뀌므로 저장소 루트를 먼저 쓴다
const cwd = process.env.CLAUDE_PROJECT_DIR ?? input?.cwd ?? process.cwd();

if (typeof filePath !== 'string' || !existsSync(filePath)) process.exit(0);
const extension = extname(filePath);
if (!FORMAT_EXTENSIONS.has(extension)) process.exit(0);

const run = (args) => spawnSync('pnpm', ['exec', ...args], { cwd, encoding: 'utf8' });

run(['oxfmt', '--no-error-on-unmatched-pattern', filePath]);

if (LINT_EXTENSIONS.has(extension) && !filePath.includes('/lint-fixtures/')) {
  // 린트 대상에서 뺀 파일(shadcn 원본 등)은 오류 없이 넘어가게 한다
  const lint = run(['oxlint', '--fix', '--no-error-on-unmatched-pattern', filePath]);
  if (lint.status !== 0) {
    process.stderr.write(`린트 오류가 남았습니다. 고쳐 주세요:\n${lint.stdout}${lint.stderr}`);
    process.exit(2);
  }
}
