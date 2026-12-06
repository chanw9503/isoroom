/**
 * 커밋 메시지가 `<깃모지> <타입>(<범위>): <설명>` 형식인지 검사한다.
 * 기준: .claude/rules/commits.md. lefthook commit-msg 훅이 실행한다.
 */
import { readFileSync } from 'node:fs';

/** 깃모지 → 타입. 비교 전에 보이지 않는 문자 U+FE0F를 지우므로 키에도 넣지 않는다. */
const TYPE_BY_GITMOJI: Record<string, string> = {
  '✨': 'feat',
  '🐛': 'fix',
  '♻': 'refactor',
  '⚡': 'perf',
  '💄': 'ui',
  '✅': 'test',
  '📝': 'docs',
  '🗃': 'db',
  '🔧': 'chore',
  '⬆': 'deps',
  '👷': 'ci',
  '🤖': 'ai',
  '🔥': 'remove',
};

const ALLOWED = Object.entries(TYPE_BY_GITMOJI)
  .map(([emoji, type]) => `${emoji} ${type}`)
  .join(', ');

export type CommitCheckResult = { ok: true } | { ok: false; reason: string };

export function checkCommitMessage(message: string): CommitCheckResult {
  const title = message.split('\n')[0] ?? '';
  if (title.startsWith('Merge ') || title.startsWith('Revert "')) return { ok: true };

  const normalized = title.replaceAll('️', '');
  const match = /^(\S+) ([a-z]+)(?:\(([^)]*)\))?: ?(.*)$/u.exec(normalized);
  if (!match) {
    return {
      ok: false,
      reason: `"<깃모지> <타입>(<범위>): <설명>" 형식이 아닙니다. 예: ✨ feat(booking): 예약 신청 API 추가`,
    };
  }
  const [, emoji = '', type = '', scope, description = ''] = match;

  const expectedType = TYPE_BY_GITMOJI[emoji];
  if (!expectedType)
    return { ok: false, reason: `알 수 없는 깃모지 "${emoji}"입니다. 쓸 수 있는 것: ${ALLOWED}` };
  if (expectedType !== type) {
    return {
      ok: false,
      reason: `깃모지와 타입의 짝이 맞지 않습니다: ${emoji}는 ${expectedType}입니다.`,
    };
  }
  if (scope !== undefined && !/^[a-z0-9-]+$/.test(scope)) {
    return { ok: false, reason: `범위 "${scope}"는 소문자·숫자·하이픈만 씁니다.` };
  }
  if (description.trim() === '') return { ok: false, reason: '설명이 비어 있습니다.' };

  return { ok: true };
}

if (import.meta.main) {
  const file = process.argv[2];
  if (!file) {
    console.error('사용법: node scripts/check-commit-msg.ts <커밋 메시지 파일>');
    process.exit(1);
  }
  const result = checkCommitMessage(readFileSync(file, 'utf8'));
  if (!result.ok) {
    console.error(`커밋 메시지 형식 오류: ${result.reason}\n규칙: .claude/rules/commits.md`);
    process.exit(1);
  }
}
