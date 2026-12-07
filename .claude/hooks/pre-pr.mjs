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
  CHECK_STEP,
  STEPS,
  changedFiles,
  currentHead,
  evaluate,
  hasUncommittedChanges,
  readState,
  reportPath,
  requiredSteps,
  writeState,
} from './pre-pr-state.mjs';

/** CI(.github/workflows/ci.yml) "검사" 작업과 같은 순서. 빌드·사용자 흐름(e2e)은 CI에 맡긴다. */
const CHECK_SCRIPTS = ['format:check', 'lint', 'lint:fixtures', 'typecheck', 'test'];
const MIN_REASON_LENGTH = 10;

const cwd = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const [command, ...args] = process.argv.slice(2);

function fail(message) {
  process.stderr.write(`${message}\n`);
  process.exit(1);
}

function findStep(id) {
  const step = STEPS.find((s) => s.id === id);
  if (!step) fail(`모르는 단계입니다: ${id}\n가능한 단계: ${STEPS.map((s) => s.id).join(', ')}`);
  return step;
}

function save(stepId, record) {
  const state = readState(cwd);
  state.steps = { ...state.steps, [stepId]: { ...record, head: currentHead(cwd) } };
  writeState(cwd, state);
}

function status(base = 'main') {
  const files = changedFiles(cwd, base);
  if (files === null)
    fail(
      `기준 브랜치 \`${base}\`와 비교할 수 없습니다. \`git fetch --depth=50 origin ${base}\` 후 다시.`,
    );
  const state = readState(cwd);
  const required = new Set(requiredSteps(files).map((s) => s.id));
  const lines = [`바뀐 파일 ${files.length}개 (기준: ${base})`];
  for (const step of [...STEPS, CHECK_STEP]) {
    const record = state.steps?.[step.id];
    const needed = step === CHECK_STEP || required.has(step.id);
    const mark = !needed ? '·' : record?.skipped ? '↷' : record ? '✓' : '○';
    const note = !needed
      ? '이 변경엔 필요 없음'
      : record?.skipped
        ? `건너뜀: ${record.reason}`
        : '';
    lines.push(`${mark} ${step.id} — ${step.title}${note ? ` (${note})` : ''}`);
  }
  const result = evaluate(cwd, base);
  lines.push(
    result.ok
      ? '\nPR을 만들어도 됩니다.'
      : `\n남은 것:\n${result.problems.map((p) => `- ${p}`).join('\n')}`,
  );
  process.stdout.write(`${lines.join('\n')}\n`);
}

function record(stepId, report) {
  findStep(stepId);
  if (!report || !existsSync(report))
    fail('보고서 파일 경로를 주세요. 리뷰 에이전트의 답을 파일로 저장한 뒤 기록합니다.');
  if (readFileSync(report, 'utf8').trim().length === 0) fail('보고서가 비어 있습니다.');
  save(stepId, { recordedAt: new Date().toISOString() });
  copyFileSync(report, reportPath(cwd, stepId));
  process.stdout.write(`${stepId} 기록함.\n`);
}

function skip(stepId, reason) {
  findStep(stepId);
  if (!reason || reason.trim().length < MIN_REASON_LENGTH) {
    fail(
      `건너뛰는 이유를 ${MIN_REASON_LENGTH}자 이상 적어 주세요. 이 이유는 PR 설명에도 적습니다.`,
    );
  }
  save(stepId, { skipped: true, reason: reason.trim(), recordedAt: new Date().toISOString() });
  process.stdout.write(`${stepId} 건너뜀: ${reason.trim()}\n`);
}

function check() {
  if (hasUncommittedChanges(cwd))
    fail('커밋 안 된 변경이 있습니다. 커밋한 뒤 검사합니다 (검사한 코드 = PR에 올라갈 코드).');
  for (const script of CHECK_SCRIPTS) {
    process.stdout.write(`▶ pnpm ${script}\n`);
    const result = spawnSync('pnpm', ['run', script], { cwd, stdio: 'inherit' });
    if (result.status !== 0) fail(`✗ pnpm ${script} 실패. 고치고 커밋한 뒤 다시 돌리세요.`);
  }
  save(CHECK_STEP.id, { passed: CHECK_SCRIPTS, recordedAt: new Date().toISOString() });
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
