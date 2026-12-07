// PR 전 점검(/pre-pr)의 상태를 읽고 쓰는 공용 코드. 훅(pre-pr-gate.mjs)과 명령(pre-pr.mjs)이 같이 쓴다.
// 상태는 저장소에 커밋되지 않도록 `.git/isoroom-pre-pr/<브랜치>/` 아래에 둔다.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const STATE_DIR_NAME = 'isoroom-pre-pr';

/** 점검 단계. `when`이 바뀐 파일 목록에서 참이면 PR 전에 꼭 해야 한다. */
export const STEPS = [
  {
    id: 'design-review',
    title: '디자인·접근성 리뷰 (design-reviewer 에이전트, 모바일·PC 스크린샷)',
    when: (files) => files.some((f) => /^src\/client\/.*\.(tsx|css)$/.test(f)),
  },
  {
    id: 'frontend-review',
    title: '프론트엔드 코드 리뷰 (frontend-reviewer 에이전트)',
    when: (files) => files.some((f) => /^src\/client\/.*\.(ts|tsx|css)$/.test(f)),
  },
  {
    id: 'booking-rules-review',
    title: '예약 규칙 리뷰 (booking-rules-reviewer 에이전트)',
    when: (files) =>
      files.some((f) => /^(src\/worker\/(services|repositories|jobs|db)\/|migrations\/)/.test(f)),
  },
  {
    id: 'perf-review',
    title: '3D 성능 측정 (mobile-perf-checker 에이전트)',
    when: (files) => files.some((f) => f.startsWith('src/client/three/')),
  },
  {
    id: 'simplify',
    title: '정리 (/simplify)',
    when: (files) => files.some((f) => /\.(ts|tsx|mjs|js)$/.test(f)),
  },
];

/** 마지막 단계: 리뷰 반영과 정리가 끝난 커밋에서 검사가 통과해야 한다. */
export const CHECK_STEP = {
  id: 'checks',
  title: '검사 (format·lint·lint:fixtures·typecheck·test)',
};

export function git(cwd, args) {
  const result = spawnSync('git', args, { cwd, encoding: 'utf8' });
  return result.status === 0 ? result.stdout.trim() : null;
}

export function currentBranch(cwd) {
  return git(cwd, ['rev-parse', '--abbrev-ref', 'HEAD']);
}

export function currentHead(cwd) {
  return git(cwd, ['rev-parse', 'HEAD']);
}

/** 추적 중인 파일에 커밋 안 된 변경이 있는가. 새 파일(untracked)은 PR에 안 들어가므로 보지 않는다. */
export function hasUncommittedChanges(cwd) {
  const status = git(cwd, ['status', '--porcelain', '--untracked-files=no']);
  return status === null || status.length > 0;
}

/** 기준 브랜치와 갈라진 뒤 바뀐 파일. 비교할 수 없으면 null. */
export function changedFiles(cwd, base) {
  for (const ref of [`origin/${base}`, base]) {
    if (git(cwd, ['rev-parse', '--verify', '--quiet', ref]) === null) continue;
    const out = git(cwd, ['diff', '--name-only', `${ref}...HEAD`]);
    if (out !== null) return out.split('\n').filter(Boolean);
  }
  return null;
}

export function requiredSteps(files) {
  return STEPS.filter((step) => step.when(files));
}

function stateDir(cwd) {
  const gitDir = git(cwd, ['rev-parse', '--absolute-git-dir']);
  const branch = currentBranch(cwd);
  if (!gitDir || !branch) return null;
  return join(gitDir, STATE_DIR_NAME, branch.replaceAll('/', '__'));
}

export function readState(cwd) {
  const dir = stateDir(cwd);
  const file = dir && join(dir, 'state.json');
  if (!file || !existsSync(file)) return { steps: {} };
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return { steps: {} };
  }
}

export function writeState(cwd, state) {
  const dir = stateDir(cwd);
  if (!dir) throw new Error('git 저장소 안에서 실행해 주세요.');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'state.json'), `${JSON.stringify(state, null, 2)}\n`);
  return dir;
}

export function reportPath(cwd, stepId) {
  const dir = stateDir(cwd);
  return dir && join(dir, `${stepId}.md`);
}

/**
 * PR을 열어도 되는지 판단한다.
 * @returns {{ ok: boolean, problems: string[], skipped: string[] }}
 */
export function evaluate(cwd, base) {
  const files = changedFiles(cwd, base);
  if (files === null) {
    return {
      ok: false,
      problems: [
        `기준 브랜치 \`${base}\`와 비교할 수 없습니다. \`git fetch --depth=50 origin ${base}\` 후 다시 시도하세요.`,
      ],
      skipped: [],
    };
  }

  const state = readState(cwd);
  const problems = [];
  const skipped = [];

  for (const step of requiredSteps(files)) {
    const record = state.steps?.[step.id];
    if (!record) problems.push(`${step.id}: ${step.title} — 아직 안 했습니다.`);
    else if (record.skipped) skipped.push(`${step.id}: ${record.reason}`);
  }

  const head = currentHead(cwd);
  const checks = state.steps?.[CHECK_STEP.id];
  if (hasUncommittedChanges(cwd)) {
    problems.push('커밋 안 된 변경이 있습니다. 커밋한 뒤 검사를 다시 돌리세요.');
  } else if (!checks || checks.head !== head) {
    problems.push(
      `${CHECK_STEP.id}: ${CHECK_STEP.title} — 지금 커밋(${head?.slice(0, 7)})에서 통과한 기록이 없습니다. \`node .claude/hooks/pre-pr.mjs check\``,
    );
  }

  return { ok: problems.length === 0, problems, skipped };
}

/** gh CLI로 PR을 만드는 명령인가. `gh pr create`, 또는 `gh api …/pulls`에 POST. */
export function isPullRequestCreate(command) {
  if (/\bgh\s+pr\s+(create|new)\b/.test(command)) return true;
  const api = command.match(/\bgh\s+api\b[^\n;&|]*?\/pulls(?=["'\s?]|$)[^\n;&|]*/);
  if (!api) return false;
  const call = api[0];
  if (/(-X|--method)[\s=]+["']?GET\b/i.test(call)) return false;
  return (
    /(-X|--method)[\s=]+["']?POST\b/i.test(call) ||
    /\s(-f|-F|--field|--raw-field|--input)[\s=]/.test(call)
  );
}

/** PR의 기준 브랜치. 명령에 없으면 main. */
export function baseBranch(command) {
  const match =
    command.match(/(?:--base|-B)[\s=]+["']?([\w./-]+)/) ??
    command.match(/-[fF]\s+["']?base=([\w./-]+)/);
  return match?.[1] ?? 'main';
}
