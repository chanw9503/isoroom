// 아이소룸 전용 린트 규칙 (Oxlint JS 플러그인, ESLint 규칙 API 형식).
// 규칙 설명: .claude/rules/tooling.md "우리 규칙", 예제: lint-fixtures/
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// 저장소 루트. 실행한 폴더(cwd)가 아니라 이 파일 위치로 정해야 하위 폴더·편집기에서도 같게 동작한다.
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

const KST_FILE = 'src/shared/time/kst.ts';

/** 검사 대상 파일의 저장소 기준 경로. lint-fixtures/ 예제는 그 아래를 src/ 경로처럼 본다. */
function projectPath(context) {
  const relative = path.relative(REPO_ROOT, context.filename).split(path.sep).join('/');
  return relative.replace(/^lint-fixtures\//, '');
}

const noRawDate = {
  meta: {
    type: 'problem',
    docs: { description: '시각은 src/shared/time/kst.ts로만 만든다 (CLAUDE.md 절대 규칙 2)' },
  },
  create(context) {
    if (projectPath(context) === KST_FILE) return {};
    const report = (node, what) =>
      context.report({
        node,
        message: `${what} 대신 src/shared/time/kst.ts의 함수를 쓰세요 (한국 시간·UTC 밀리초 규칙).`,
      });
    return {
      NewExpression(node) {
        if (node.callee.type === 'Identifier' && node.callee.name === 'Date')
          report(node, 'new Date()');
      },
      MemberExpression(node) {
        if (node.computed || node.property.type !== 'Identifier') return;
        if (
          node.object.type === 'Identifier' &&
          node.object.name === 'Date' &&
          node.property.name === 'now'
        ) {
          report(node, 'Date.now()');
        }
        if (node.property.name === 'toLocaleString') report(node, 'toLocaleString()');
      },
    };
  },
};

/** 가져오는 경로를 저장소 기준 경로로 바꾼다. 패키지면 null. */
function resolveImport(fromFile, source) {
  const aliases = {
    '@client/': 'src/client/',
    '@worker/': 'src/worker/',
    '@shared/': 'src/shared/',
  };
  for (const [alias, target] of Object.entries(aliases)) {
    if (source.startsWith(alias)) return target + source.slice(alias.length);
  }
  if (source.startsWith('.'))
    return path.posix.normalize(path.posix.join(path.posix.dirname(fromFile), source));
  return null;
}

/** src/client 바로 아래에 둘 수 있는 폴더 (ADR 0034). 루트의 파일(app.tsx 등)은 따로 본다. */
const CLIENT_FOLDERS = ['api', 'features', 'routes', 'shared', 'stores', 'styles', 'test', 'three'];

/** src/client 안의 위치: { area: 'features', feature: 'booking' } 같은 형태. */
function clientArea(file) {
  const match = /^src\/client\/([^/]+)(\/([^/]+))?/.exec(file);
  if (!match) return null;
  const isFolder = match[2] !== undefined;
  return {
    area: match[1],
    feature: match[1] === 'features' ? match[3] : undefined,
    isUnknownFolder: isFolder && !CLIENT_FOLDERS.includes(match[1]),
  };
}

/** 가져오기가 규칙을 어기면 이유 문장, 아니면 null. */
function violation(from, to, typeOnly) {
  if (
    from.startsWith('src/shared/') &&
    (to.startsWith('src/client/') || to.startsWith('src/worker/'))
  ) {
    return 'shared는 화면·서버 코드를 가져올 수 없습니다 (양쪽이 함께 쓰는 순수 코드).';
  }
  if (from.startsWith('src/worker/') && to.startsWith('src/client/')) {
    return '서버는 화면 코드를 가져올 수 없습니다.';
  }
  if (from.startsWith('src/client/') && to.startsWith('src/worker/') && !typeOnly) {
    return '화면은 서버 코드를 가져올 수 없습니다. API 타입은 `import type`으로만 가져옵니다.';
  }
  if (from.startsWith('src/worker/routes/') && to.startsWith('src/worker/repositories/')) {
    return 'routes는 repositories를 직접 부르지 않습니다. services를 거칩니다.';
  }
  const fromArea = clientArea(from);
  const toArea = clientArea(to);
  if (!fromArea || !toArea) return null;

  for (const where of [fromArea, toArea]) {
    if (where.isUnknownFolder) {
      return `src/client/${where.area}/는 정해진 폴더가 아닙니다. 공용 코드는 src/client/shared/ 아래에 둡니다 (ADR 0034).`;
    }
  }

  if (fromArea.area === 'features') {
    if (toArea.area === 'features' && toArea.feature !== fromArea.feature) {
      return `기능끼리는 서로 가져오지 않습니다 (${fromArea.feature} → ${toArea.feature}). 페이지가 조립하세요.`;
    }
    if (fromArea.feature === 'admin' && toArea.area === 'three') {
      return '관리자 화면은 3D 코드를 가져오지 않습니다 (관리자 화면 묶음에 3D가 섞이지 않게).';
    }
    if (toArea.area === 'routes') return '기능은 페이지(routes)를 가져오지 않습니다.';
    return null;
  }
  if (fromArea.area === 'three' && (toArea.area === 'features' || toArea.area === 'routes')) {
    return '3D 코드는 기능·페이지를 가져오지 않습니다.';
  }
  if (fromArea.area === 'shared' && ['features', 'routes', 'three'].includes(toArea.area)) {
    return `client/shared는 ${toArea.area}를 가져오지 않습니다 (공용 코드는 기능을 몰라야 합니다).`;
  }
  return null;
}

const importBoundaries = {
  meta: {
    type: 'problem',
    docs: { description: '폴더 사이 가져오기 방향 (.claude/rules/frontend-components.md)' },
  },
  create(context) {
    const from = projectPath(context);
    if (!from.startsWith('src/')) return {};
    const check = (node, typeOnly) => {
      if (!node.source || typeof node.source.value !== 'string') return;
      const to = resolveImport(from, node.source.value);
      if (!to) return;
      const reason = violation(from, to, typeOnly);
      if (reason) context.report({ node: node.source, message: reason });
    };
    return {
      ImportDeclaration(node) {
        check(node, node.importKind === 'type');
      },
      ExportNamedDeclaration(node) {
        check(node, node.exportKind === 'type');
      },
      ExportAllDeclaration(node) {
        check(node, node.exportKind === 'type');
      },
      ImportExpression(node) {
        if (node.source.type !== 'Literal') return;
        check(node, false);
      },
    };
  },
};

export default {
  meta: { name: 'isoroom' },
  rules: {
    'no-raw-date': noRawDate,
    'import-boundaries': importBoundaries,
  },
};
