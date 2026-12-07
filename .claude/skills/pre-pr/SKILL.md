---
name: pre-pr
description: PR을 만들기 직전에 쓴다 — gh pr create·gh api …/pulls를 부르기 전, 사람이 "PR 올려줘"라고 할 때, 또는 훅이 "PR 전 점검이 끝나지 않아"라며 PR 생성을 막았을 때.
argument-hint: [기준 브랜치, 기본 main]
---

# PR 전 점검

모든 PR은 이 순서를 거친다. 기억에 맡기지 않도록 `.claude/hooks/pre-pr-gate.mjs` 훅이 PR 만들기 명령을 가로채서, 기록이 빠졌으면 막는다. 기록은 `node .claude/hooks/pre-pr.mjs`로만 한다 (`.git/isoroom-pre-pr/`에 저장, 커밋 안 됨).

```bash
node .claude/hooks/pre-pr.mjs status [기준브랜치]   # 이 변경에 필요한 단계와 남은 단계
```

`status`가 "이 변경엔 필요 없음"이라고 한 단계는 하지 않는다. 기준 브랜치가 `main`이 아니면(쌓은 PR) 모든 명령에 그 브랜치를 넘긴다.

## 0. 시작 전 확인

- 커밋 안 된 변경이 없고, 브랜치가 `feat/…`·`fix/…` 등이다.
- 계획이 필요한 일(예약 규칙, DB, 3D, 새 화면)이면 `docs/superpowers/plans/`에 계획이 있다. 없으면 PR 전에 멈추고 사람에게 알린다.

## 1. 디자인·접근성 리뷰 — `design-review`

1. 화면을 띄운다: `pnpm dev` (백그라운드), 필요하면 `pnpm db:migrate:local && pnpm db:seed:local`.
2. 바뀐 화면마다 폰·PC 스크린샷을 찍는다. 상태가 여럿이면(빈·선택됨·에러) 상태마다.
   ```bash
   mkdir -p /tmp/pre-pr-screens
   pnpm exec playwright screenshot --device="iPhone 15" --full-page --wait-for-timeout=1500 http://localhost:5173/<경로> /tmp/pre-pr-screens/<화면>-m.png
   pnpm exec playwright screenshot --viewport-size="1440, 900" --full-page --wait-for-timeout=1500 http://localhost:5173/<경로> /tmp/pre-pr-screens/<화면>-pc.png
   ```
   상호작용이 필요한 상태는 짧은 Playwright 스크립트로 찍는다.
3. `design-reviewer` 에이전트에게 스크린샷 경로와, 있으면 시안 이미지 경로를 준다.
4. 답을 파일로 저장하고 기록한다: `node .claude/hooks/pre-pr.mjs record design-review /tmp/pre-pr-design.md`

스크린샷은 PR 설명의 모바일·PC 칸에도 쓴다.

## 2. 코드 리뷰 — `frontend-review`, `booking-rules-review`, `perf-review`

필요한 리뷰 에이전트를 **한 메시지에서 동시에** 부른다. 각자 기준 브랜치를 알려 준다.

| 단계 | 에이전트 | 언제 |
| --- | --- | --- |
| `frontend-review` | `frontend-reviewer` | `src/client` 변경 |
| `booking-rules-review` | `booking-rules-reviewer` | services·repositories·jobs·db·migrations 변경 |
| `perf-review` | `mobile-perf-checker` | `src/client/three` 변경 |

토스 `frontend-fundamentals` 플러그인이 켜져 있으면 `/frontend-fundamentals:review` 결과도 `frontend-review` 보고서 아래에 붙인다.
각 답을 파일로 저장해 `record <단계> <파일>`로 기록한다.

## 3. 리뷰 반영

`superpowers:receiving-code-review`를 따른다. 지적마다 코드를 직접 확인하고 정한다.

- **받아들임**: 고친다. 동작이 바뀌면 테스트 먼저 (`.claude/rules/testing.md`). 커밋은 `.claude/rules/commits.md`의 깃모지(`🐛 fix`, `💄 ui`, `♻️ refactor`)로.
- **거절**: 이유를 한 줄로 적는다 (틀린 지적, 우리 규칙과 충돌, 이번 범위 밖 → 이슈로).
- 받아들임/거절 목록은 5단계의 PR 설명 "AI 리뷰 결과"에 그대로 옮긴다.

"꼭 고침"을 거절하거나 고치는 데 설계 변경이 필요하면 멈추고 사람에게 묻는다.

## 4. 정리 — `simplify`

Claude Code 기본 스킬 `/simplify`를 실행해 바뀐 코드의 중복·불필요한 복잡함을 줄인다. 동작은 바꾸지 않는다. 바뀌면 `♻️ refactor` 커밋.
무엇을 바꿨는지(또는 "바꿀 것 없음"과 이유) 적은 파일을 `record simplify <파일>`로 기록한다.

## 5. 검사 — `checks`

모든 변경을 커밋한 뒤:

```bash
node .claude/hooks/pre-pr.mjs check
```

CI "검사" 작업과 같은 명령(format:check → lint → lint:fixtures → typecheck → test:coverage → build → check:bundle)을 돌리고, 모두 통과하면 지금 커밋을 기록한다. 실패하면 `superpowers:systematic-debugging`으로 원인을 찾아 고치고, 커밋하고, 다시 돌린다. 테스트를 지우거나 `skip`하지 않는다 (절대 규칙 9).
검사 뒤에 커밋을 더 하면 기록이 무효가 되어 다시 돌려야 한다.

## 6. PR 만들기

`.github/pull_request_template.md`를 채운다. 특히:

- **확인한 것**: 1단계 스크린샷(폰·PC)
- **AI 활용 → AI 리뷰 결과**: 단계별 받아들인 것 / 거절한 것과 이유
- 건너뛴 단계가 있으면 그 이유

그 다음 PR을 만든다. 훅이 막으면 메시지에 적힌 남은 단계를 하고 다시 시도한다.

## 건너뛰기

단계가 이 변경에 맞지 않을 때만 (예: 화면 모양은 그대로이고 `aria-label`만 바꿈):

```bash
node .claude/hooks/pre-pr.mjs skip design-review "화면 모양은 그대로이고 aria-label만 바꿈"
```

`checks`는 건너뛸 수 없다. "시간이 없어서", "작은 변경이라서"는 이유가 아니다. 건너뛴 이유는 PR 설명에 적는다.

## 흔한 실수

| 실수 | 바른 방법 |
| --- | --- |
| 리뷰 전에 `check`부터 돌림 | 리뷰 반영·정리로 커밋이 생기므로 `check`는 마지막 |
| 폰 스크린샷만 찍음 | 폰·PC 둘 다. 1024px 경계(`lg`) 근처가 바뀌었으면 1024px도 |
| 리뷰 답을 기록하지 않고 PR 설명에만 적음 | `record`로 남겨야 훅이 통과시킨다 |
| 기록 파일을 직접 만들거나 고침 | 훅이 막는다. `pre-pr.mjs`로만 |
| 다른 사람의 브랜치에서 실행 | 자기 브랜치에서만 |
