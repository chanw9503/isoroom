# 009. 린트·포맷은 Oxlint + Oxfmt

- 상태: 채택
- 날짜: 2026-12-05

## 맥락

빠른 도구를 원하고, TanStack Query·Router, R3F, Drizzle 전용 규칙도 필요.

## 결정

Oxlint(JS 플러그인으로 ESLint 플러그인 실행) + Oxfmt. 세미콜론, 작은따옴표, 100자.

## 검토한 대안

Biome (라이브러리 전용 규칙을 못 씀), ESLint + Prettier (느림).

## 결과

빠르면서 전용 규칙 유지. JS 플러그인 기능이 아직 새로움.
