#!/usr/bin/env node
// Claude Code PreToolUse 훅: PR을 만들기 전에 /pre-pr 점검이 끝났는지 확인한다.
// 끝나지 않았으면 종료 코드 2로 PR 생성을 막고, 남은 단계를 Claude에게 돌려준다.
// 점검 기록 파일을 손으로 고치는 것도 막는다. 명령 비교는 문자열이라 빈틈이 있을 수 있다 (사람 리뷰가 최종).
import { readFileSync } from 'node:fs';
import { baseBranch, evaluate, isPullRequestCreate, STATE_DIR_NAME } from './pre-pr-state.mjs';

function readInput() {
  try {
    return JSON.parse(readFileSync(0, 'utf8'));
  } catch {
    return {};
  }
}

function block(message) {
  process.stderr.write(message);
  process.exit(2);
}

const input = readInput();
const toolName = input.tool_name ?? '';
const toolInput = input.tool_input ?? {};
const cwd = process.env.CLAUDE_PROJECT_DIR ?? input.cwd ?? process.cwd();

// 점검 기록은 pre-pr.mjs 명령으로만 쓴다
const touchedPath = toolInput.file_path ?? toolInput.notebook_path ?? '';
if (
  /^(Write|Edit|MultiEdit|NotebookEdit)$/.test(toolName) &&
  touchedPath.includes(STATE_DIR_NAME)
) {
  block('PR 전 점검 기록은 직접 고칠 수 없습니다. `node .claude/hooks/pre-pr.mjs`로 기록하세요.');
}

const command = typeof toolInput.command === 'string' ? toolInput.command : '';
if (toolName === 'Bash' && command.includes(STATE_DIR_NAME)) {
  block('PR 전 점검 기록은 직접 고칠 수 없습니다. `node .claude/hooks/pre-pr.mjs`로 기록하세요.');
}

const createsPullRequest =
  /create_pull_request/.test(toolName) || (toolName === 'Bash' && isPullRequestCreate(command));
if (!createsPullRequest) process.exit(0);

const base = toolInput.base ?? baseBranch(command);
const result = evaluate(cwd, base);
if (!result.ok) {
  block(
    [
      'PR 전 점검(/pre-pr)이 끝나지 않아 PR을 만들지 않았습니다. `.claude/skills/pre-pr/SKILL.md` 순서대로 마저 하세요:',
      ...result.problems.map((p) => `- ${p}`),
      '상태 보기: `node .claude/hooks/pre-pr.mjs status`',
    ].join('\n'),
  );
}

if (result.skipped.length > 0) {
  // 통과는 시키되, 건너뛴 단계와 이유를 PR 설명에 적도록 알린다
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        additionalContext: `건너뛴 점검이 있습니다. PR 설명 "AI 활용"에 이유를 적었는지 확인하세요:\n${result.skipped.join('\n')}`,
      },
    }),
  );
}
