import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

// pre-pr-state.mjs의 CHECK_SCRIPTS와 같아야 한다. 어긋나면 없는 스크립트를 부르다 아래 테스트가 실패한다.
const CHECK_SCRIPTS = [
  'format:check',
  'lint',
  'lint:fixtures',
  'typecheck',
  'test:coverage',
  'build',
  'check:bundle',
];

const GATE = join(import.meta.dirname, 'pre-pr-gate.mjs');
const CLI = join(import.meta.dirname, 'pre-pr.mjs');

let repo: string;

function sh(cmd: string, args: string[]) {
  const result = spawnSync(cmd, args, { cwd: repo, encoding: 'utf8' });
  if (result.status !== 0) throw new Error(`${cmd} ${args.join(' ')}\n${result.stderr}`);
  return result.stdout;
}

function writeRepoFile(path: string, content = 'x\n') {
  mkdirSync(dirname(join(repo, path)), { recursive: true });
  writeFileSync(join(repo, path), content);
}

function commit(path: string, content?: string) {
  writeRepoFile(path, content);
  sh('git', ['add', '-A']);
  sh('git', ['commit', '-qm', `change ${path}`]);
}

/** 검사 스크립트가 모두 성공(또는 failing 하나만 실패)하는 가짜 package.json */
function packageJson(failing?: string) {
  const scripts = Object.fromEntries(
    CHECK_SCRIPTS.map((s) => [s, `node -e "process.exit(${s === failing ? 1 : 0})"`]),
  );
  return JSON.stringify({ name: 'fake', private: true, scripts });
}

/** Claude Code가 도구를 쓰기 전에 훅을 부르는 것처럼 실행한다. */
function runGate(toolName: string, toolInput: Record<string, unknown>) {
  const input = JSON.stringify({
    hook_event_name: 'PreToolUse',
    tool_name: toolName,
    tool_input: toolInput,
    cwd: repo,
  });
  return spawnSync('node', [GATE], {
    input,
    cwd: repo,
    encoding: 'utf8',
    env: { ...process.env, CLAUDE_PROJECT_DIR: repo },
  });
}

function prCreate(extra = '') {
  return runGate('Bash', { command: `gh pr create --title "x" --body "y"${extra}` });
}

function runCli(...args: string[]) {
  return spawnSync('node', [CLI, ...args], {
    cwd: repo,
    encoding: 'utf8',
    env: { ...process.env, CLAUDE_PROJECT_DIR: repo },
  });
}

function recordReview(step: string) {
  const report = join(repo, '..', `${step}.md`);
  writeFileSync(report, '| 판정 | 내용 |\n| 문제없음 | - |\n');
  const result = runCli('record', step, report);
  expect(result.status).toBe(0);
}

beforeEach(() => {
  const root = mkdtempSync(join(tmpdir(), 'isoroom-pre-pr-'));
  repo = join(root, 'repo');
  mkdirSync(repo);
  sh('git', ['init', '-q', '-b', 'main']);
  sh('git', ['config', 'user.email', 'test@example.com']);
  sh('git', ['config', 'user.name', 'test']);
  commit('package.json', packageJson());
  sh('git', ['checkout', '-qb', 'feat/sample']);
});

afterEach(() => {
  rmSync(dirname(repo), { recursive: true, force: true });
});

describe('PR 전 점검 훅', () => {
  it('PR을 만드는 명령이 아니면 그냥 통과시킨다', () => {
    // 준비
    commit('src/client/features/a/a.tsx');

    // 실행
    const result = runGate('Bash', { command: 'git push -u origin feat/sample' });

    // 확인
    expect(result.status).toBe(0);
  });

  it('화면을 바꾸고 점검 없이 PR을 만들려 하면 막고 남은 단계를 알려준다', () => {
    // 준비
    commit('src/client/features/a/a.tsx');

    // 실행
    const result = prCreate();

    // 확인
    expect(result.status).toBe(2);
    for (const step of ['design-review', 'frontend-review', 'simplify', 'checks']) {
      expect(result.stderr).toContain(step);
    }
    expect(result.stderr).not.toContain('booking-rules-review');
  });

  it('필요한 리뷰와 검사를 모두 기록하면 PR을 만들 수 있다', () => {
    // 준비
    commit('src/client/features/a/a.tsx');
    for (const step of ['design-review', 'frontend-review', 'simplify']) recordReview(step);
    expect(runCli('check').status).toBe(0);

    // 실행
    const result = prCreate();

    // 확인
    expect(result.status).toBe(0);
  });

  it('검사한 뒤 새 커밋을 하면 검사를 다시 하라고 막는다', () => {
    // 준비
    commit('docs/a.md');
    expect(runCli('check').status).toBe(0);
    commit('docs/b.md');

    // 실행
    const result = prCreate();

    // 확인
    expect(result.status).toBe(2);
    expect(result.stderr).toContain('checks');
  });

  it('커밋 안 된 변경이 있으면 검사 기록이 있어도 막는다', () => {
    // 준비
    commit('docs/a.md');
    expect(runCli('check').status).toBe(0);
    writeRepoFile('docs/a.md', 'changed\n');

    // 실행
    const result = prCreate();

    // 확인
    expect(result.status).toBe(2);
    expect(result.stderr).toContain('커밋 안 된 변경');
  });

  it('문서만 바꾸면 검사만 통과하면 된다', () => {
    // 준비
    commit('docs/a.md');
    expect(runCli('check').status).toBe(0);

    // 실행
    const result = prCreate();

    // 확인
    expect(result.status).toBe(0);
  });

  it('예약 규칙 파일을 바꾸면 예약 규칙 리뷰가 필요하다', () => {
    // 준비
    commit('src/worker/services/booking-service.ts');

    // 실행
    const result = prCreate();

    // 확인
    expect(result.stderr).toContain('booking-rules-review');
    expect(result.stderr).not.toContain('design-review');
  });

  it('3D 파일을 바꾸면 성능 측정이 필요하다', () => {
    // 준비
    commit('src/client/three/scene.tsx');

    // 실행
    const result = prCreate();

    // 확인
    expect(result.stderr).toContain('perf-review');
  });

  it('gh api로 PR을 만드는 POST도 막고, 목록을 읽는 GET은 통과시킨다', () => {
    // 준비
    commit('src/client/features/a/a.tsx');

    // 실행
    const create = runGate('Bash', {
      command: 'gh api repos/o/r/pulls -f title=x -f head=feat/sample -f base=main',
    });
    const list = runGate('Bash', { command: 'gh api "repos/o/r/pulls?state=open"' });
    const assign = runGate('Bash', {
      command: 'gh api -X POST repos/o/r/issues/3/assignees -f assignees[]=me',
    });

    // 확인
    expect(create.status).toBe(2);
    expect(list.status).toBe(0);
    expect(assign.status).toBe(0);
  });

  it('GitHub MCP 도구로 PR을 만들어도 막는다', () => {
    // 준비
    commit('src/client/features/a/a.tsx');

    // 실행
    const result = runGate('mcp__github__create_pull_request', {
      title: 'x',
      head: 'feat/sample',
      base: 'main',
    });

    // 확인
    expect(result.status).toBe(2);
  });

  it('기준 브랜치를 지정하면 그 브랜치와 비교한다', () => {
    // 준비: 화면 변경 위에 쌓은 문서 변경만 PR로 올린다
    commit('src/client/features/a/a.tsx');
    sh('git', ['branch', 'feat/base']);
    commit('docs/a.md');
    expect(runCli('check').status).toBe(0);

    // 실행
    const result = prCreate(' --base feat/base');

    // 확인
    expect(result.status).toBe(0);
  });

  it('점검 기록 파일을 직접 고치려 하면 막는다', () => {
    // 실행
    const write = runGate('Write', {
      file_path: join(repo, '.git/isoroom-pre-pr/feat__sample/state.json'),
    });
    const bash = runGate('Bash', {
      command: 'echo {} > .git/isoroom-pre-pr/feat__sample/state.json',
    });

    // 확인
    expect(write.status).toBe(2);
    expect(bash.status).toBe(2);
  });
});

describe('PR 전 점검 기록 명령', () => {
  it('건너뛰는 이유가 너무 짧으면 거절한다', () => {
    // 준비
    commit('src/client/features/a/a.tsx');

    // 실행
    const result = runCli('skip', 'design-review', '귀찮음');

    // 확인
    expect(result.status).toBe(1);
  });

  it('이유를 적고 건너뛴 단계는 남은 단계에서 빠지고 이유가 함께 전달된다', () => {
    // 준비
    commit('src/client/features/a/a.tsx');
    expect(runCli('skip', 'design-review', '화면 모양은 그대로이고 aria 속성만 바꿈').status).toBe(
      0,
    );
    recordReview('frontend-review');
    recordReview('simplify');
    expect(runCli('check').status).toBe(0);

    // 실행
    const result = prCreate();

    // 확인
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('aria 속성만 바꿈');
  });

  it('빈 보고서는 기록하지 않는다', () => {
    // 준비
    const report = join(repo, '..', 'empty.md');
    writeFileSync(report, '  \n');

    // 실행
    const result = runCli('record', 'frontend-review', report);

    // 확인
    expect(result.status).toBe(1);
  });

  it('검사 하나가 실패하면 통과로 기록하지 않는다', () => {
    // 준비
    commit('package.json', packageJson('typecheck'));

    // 실행
    const result = runCli('check');

    // 확인
    expect(result.status).toBe(1);
    expect(prCreate().stderr).toContain('checks');
  });

  it('커밋 안 된 변경이 있으면 검사를 시작하지 않는다', () => {
    // 준비
    writeRepoFile('package.json', packageJson());
    writeRepoFile('package.json', `${packageJson()}\n`);

    // 실행
    const result = runCli('check');

    // 확인
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('커밋 안 된 변경');
  });
});
