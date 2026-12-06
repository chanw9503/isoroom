/**
 * lint-fixtures/ 의 예제마다 첫 줄 `// expect: <규칙>`대로 린트가 걸리는지 확인한다.
 * `// expect: none` 이면 오류가 하나도 없어야 한다. 하나라도 어긋나면 종료 코드 1.
 */
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = 'lint-fixtures';

type Diagnostic = { code?: string; filename?: string };

function listFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return listFiles(path);
    return /\.(ts|tsx)$/.test(entry.name) ? [path] : [];
  });
}

/** Oxlint 진단 코드 `isoroom(no-raw-date)`를 설정 이름 `isoroom/no-raw-date`로 바꾼다. */
function toRuleName(code: string): string {
  const match = /^(?:eslint-plugin-)?([\w@/-]+)\((.+)\)$/.exec(code);
  return match ? `${match[1]}/${match[2]}` : code;
}

function runOxlint(): Diagnostic[] {
  let output: string;
  try {
    output = execFileSync('pnpm', ['exec', 'oxlint', '--no-ignore', '--format=json', ROOT], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'inherit'],
    });
  } catch (error) {
    // 오류가 있으면 Oxlint는 종료 코드 1을 주지만 결과는 그대로 stdout에 있다.
    output = (error as { stdout?: string }).stdout ?? '';
  }
  const parsed = JSON.parse(output) as { diagnostics?: Diagnostic[] };
  return parsed.diagnostics ?? [];
}

const diagnostics = runOxlint();
const failures: string[] = [];

for (const file of listFiles(ROOT)) {
  const firstLine = readFileSync(file, 'utf8').split('\n')[0] ?? '';
  const expected = /^\/\/ expect: (\S+)/.exec(firstLine)?.[1];
  if (!expected) {
    failures.push(`${file}: 첫 줄에 "// expect: <규칙>"이 없습니다`);
    continue;
  }
  const rules = diagnostics
    .filter((d) => d.filename && relative('.', d.filename) === file)
    .map((d) => toRuleName(d.code ?? ''));

  if (expected === 'none') {
    if (rules.length > 0) failures.push(`${file}: 오류가 없어야 하는데 ${rules.join(', ')}`);
  } else if (!rules.includes(expected)) {
    failures.push(
      `${file}: ${expected}로 걸려야 하는데 ${rules.length ? rules.join(', ') : '통과함'}`,
    );
  }
}

if (failures.length > 0) {
  console.error(
    `린트 규칙 예제 ${failures.length}개가 기대와 다릅니다:\n- ${failures.join('\n- ')}`,
  );
  process.exit(1);
}
console.log('린트 규칙 예제가 모두 기대대로 걸립니다.');
