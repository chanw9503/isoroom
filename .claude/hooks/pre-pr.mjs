#!/usr/bin/env node
// PR 전 점검(/pre-pr) 기록 명령. 순서와 설명: .claude/skills/pre-pr/SKILL.md
//
//   node .claude/hooks/pre-pr.mjs status [기준브랜치]       해야 할 단계와 한 단계 보기
//   node .claude/hooks/pre-pr.mjs record <단계> <보고서.md>  리뷰·정리 결과 기록
//   node .claude/hooks/pre-pr.mjs skip <단계> "<이유>"        이 변경에 맞지 않는 단계를 이유와 함께 건너뜀
//   node .claude/hooks/pre-pr.mjs check                     검사를 돌리고, 통과하면 지금 커밋을 기록
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, readFileSync } from 'node:fs';
import {
  CHECK_SCRIPTS,
  CHECK_STEP,
  STEPS,
  currentHead,
  evaluate,
  hasUncommittedChanges,
  readState,
  reportPath,
  writeState,
} from './pre-pr-state.mjs';

const MIN_REASON_LENGTH = 10;

const cwd = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const [command, ...args] = process.argv.slice(2);

function fail(message) {
  process.stderr.write(`${message}\n`);
  process.exit(1);
}

function assertStep(id) {
  if (!STEPS.some((s) => s.id === id)) {
    fail(`모르는 단계입니다: ${id}\n가능한 단계: ${STEPS.map((s) => s.id).join(', ')}`);
  }
}

function save(stepId, record) {
  const state = readState(cwd);
  state.steps = {
    ...state.steps,
    [stepId]: { ...record, head: currentHead(cwd), recordedAt: new Date().toISOString() },
  };
  writeState(cwd, state);
}

function describe({ needed, record }) {
  if (!needed) return { mark: '·', note: ' (이 변경엔 필요 없음)' };
  if (record?.skipped) return { mark: '↷', note: ` (건너뜀: ${record.reason})` };
  return { mark: record ? '✓' : '○', note: '' };
}

function status(base = 'main') {
  const result = evaluate(cwd, base);
  if (result.files === null) fail(result.problems[0]);
  const lines = [`바뀐 파일 ${result.files.length}개 (기준: ${base})`];
  for (const entry of result.steps) {
    const { mark, note } = describe(entry);
    lines.push(`${mark} ${entry.step.id} — ${entry.step.title}${note}`);
  }
  lines.push(
    result.ok
      ? '\nPR을 만들어도 됩니다.'
      : `\n남은 것:\n${result.problems.map((p) => `- ${p}`).join('\n')}`,
  );
  process.stdout.write(`${lines.join('\n')}\n`);
}

function record(stepId, report) {
  assertStep(stepId);
  if (!report || !existsSync(report)) {
    fail('보고서 파일 경로를 주세요. 리뷰 에이전트의 답을 파일로 저장한 뒤 기록합니다.');
  }
  if (readFileSync(report, 'utf8').trim().length === 0) fail('보고서가 비어 있습니다.');
  save(stepId, {});
  copyFileSync(report, reportPath(cwd, stepId));
  process.stdout.write(`${stepId} 기록함.\n`);
}

function skip(stepId, reason) {
  assertStep(stepId);
  if (!reason || reason.trim().length < MIN_REASON_LENGTH) {
    fail(
      `건너뛰는 이유를 ${MIN_REASON_LENGTH}자 이상 적어 주세요. 이 이유는 PR 설명에도 적습니다.`,
    );
  }
  save(stepId, { skipped: true, reason: reason.trim() });
  process.stdout.write(`${stepId} 건너뜀: ${reason.trim()}\n`);
}

function check() {
  if (hasUncommittedChanges(cwd)) {
    fail('커밋 안 된 변경이 있습니다. 커밋한 뒤 검사합니다 (검사한 코드 = PR에 올라갈 코드).');
  }
  for (const script of CHECK_SCRIPTS) {
    process.stdout.write(`▶ pnpm ${script}\n`);
    const result = spawnSync('pnpm', ['run', script], { cwd, stdio: 'inherit' });
    if (result.status !== 0) fail(`✗ pnpm ${script} 실패. 고치고 커밋한 뒤 다시 돌리세요.`);
  }
  save(CHECK_STEP.id, { passed: CHECK_SCRIPTS });
  process.stdout.write(`검사 통과. 커밋 ${currentHead(cwd)?.slice(0, 7)} 기록함.\n`);
}

switch (command) {
  case 'status':
    status(args[0]);
    break;
  case 'record':
    record(args[0], args[1]);
    break;
  case 'skip':
    skip(args[0], args.slice(1).join(' '));
    break;
  case 'check':
    check();
    break;
  default:
    fail('사용법: node .claude/hooks/pre-pr.mjs <status|record|skip|check> …');
}
