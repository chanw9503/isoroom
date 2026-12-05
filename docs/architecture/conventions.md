# 개발 규칙

개발 규칙의 원본은 `.claude/rules/`에 있습니다. AI 에이전트는 해당 폴더 파일을 만질 때 그 규칙을 자동으로 읽고, 사람도 같은 파일을 읽습니다. 같은 내용을 두 곳에 쓰지 않기 위해 이 문서는 목록만 둡니다.

| 규칙 파일 | 적용되는 곳 | 내용 |
| --- | --- | --- |
| [CLAUDE.md](../../CLAUDE.md) | 전체 | 프로젝트 요약, 기술 스택, 명령어, 절대 규칙, 이름 규칙 |
| [commits.md](../../.claude/rules/commits.md) | 전체 | 깃모지 커밋 형식, PR 작성 |
| [writing.md](../../.claude/rules/writing.md) | 전체 | 계획·이슈·PR·ADR을 비개발자도 이해할 수 있게 쓰는 법 |
| [worker.md](../../.claude/rules/worker.md) | `src/worker`, `src/shared` | 서버 3층, 시간과 정책, 상태 전환, 무료 플랜 제약 |
| [database.md](../../.claude/rules/database.md) | DB, 마이그레이션, 시드 | 중복 예약 방지, batch 저장, 마이그레이션 |
| [error-handling.md](../../.claude/rules/error-handling.md) | 서버, 화면 API | 에러 코드, 응답 형식, 화면 처리 위치 |
| [frontend-components.md](../../.claude/rules/frontend-components.md) | `src/client` | 컴포넌트 3단, 이름, 파일 나누기, 모바일·PC |
| [data-fetching.md](../../.claude/rules/data-fetching.md) | 화면 데이터 조회 | 쿼리 키, 캐싱, 상태 위치 |
| [three-3d.md](../../.claude/rules/three-3d.md) | 3D, 층·방 보기 | 성능 규칙, 깨짐 대응, 금지 사항 |
| [testing.md](../../.claude/rules/testing.md) | 테스트 | 테스트 먼저, 반드시 테스트할 것 |
| [tooling.md](../../.claude/rules/tooling.md) | 설정 파일 | 린트·포맷·CI, 라이브러리 전용 규칙 |

AI 개발 방식 전체는 [ai-workflow.md](../ai-workflow.md)에 있습니다.
