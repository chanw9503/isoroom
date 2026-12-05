import { describe, expect, it } from 'vitest';

import { checkCommitMessage } from './check-commit-msg';

describe('커밋 메시지 검사', () => {
  it.each([
    '✨ feat(booking): 예약 신청 API 추가',
    '📝 docs: ADR 18 추가',
    '⚡️ perf(3d): 그리기 호출 줄이기',
    '⚡ perf(3d): 그리기 호출 줄이기',
    'Merge pull request #12 from chanw9503/feat/x',
    'Revert "✨ feat: 무언가"',
  ])('올바른 형식이면 통과한다: %s', (msg) => {
    // 실행
    const result = checkCommitMessage(msg);

    // 확인
    expect(result).toEqual({ ok: true });
  });

  it.each([
    ['fix: 버그 수정', '깃모지'],
    ['✨ fix: 버그 수정', '짝'],
    ['✨ feat(Booking): 예약', '범위'],
    ['✨ feat: ', '설명'],
  ])('형식이 틀리면 이유와 함께 거절한다: %s', (msg, reasonPart) => {
    // 실행
    const result = checkCommitMessage(msg);

    // 확인
    expect(result.ok).toBe(false);
    expect(!result.ok && result.reason).toContain(reasonPart);
  });
});
