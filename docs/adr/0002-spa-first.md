# 002. SPA 먼저, 검색 노출 페이지는 나중에 서버 HTML

- 상태: 채택
- 날짜: 2026-12-05

## 맥락

3D, 예약, 관리자 화면은 검색에 나올 필요가 없고, 스튜디오 소개는 나중에 필요.

## 결정

Vite + React SPA + TanStack Router. 링크 미리보기는 Worker가 og 태그를 끼워 넣고, 소개 페이지는 v1에 Hono JSX 서버 HTML로.

## 검토한 대안

처음부터 TanStack Start(서버 렌더링). 3D 화면에는 이득이 없고 복잡도만 커짐.

## 결과

단순하고 빠름. 검색 노출이 중요해지면 TanStack Start로 옮기는 것을 검토.
