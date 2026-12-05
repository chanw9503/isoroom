# 커밋, 브랜치, PR

## 커밋

형식은 `<깃모지> <타입>(<범위>): <설명>`. 설명은 한국어, 범위는 생략 가능. PR 제목도 같은 형식.

```text
✨ feat(booking): 예약 신청 API 추가
🐛 fix(3d): 인앱 브라우저에서 화면이 깨진 뒤 2D로 안 바뀌던 문제
📝 docs: ADR 18 추가
```

| 깃모지 | 타입 | 언제 |
| --- | --- | --- |
| ✨ | feat | 새 기능 |
| 🐛 | fix | 버그 수정 |
| ♻️ | refactor | 동작은 그대로, 구조 개선 |
| ⚡️ | perf | 성능 (3D 예산, 번들 크기) |
| 💄 | ui | 화면 스타일, 디자인 토큰 |
| ✅ | test | 테스트 |
| 📝 | docs | 문서, ADR |
| 🗃️ | db | 스키마, 마이그레이션, 시드 |
| 🔧 | chore | 설정, 스크립트 |
| ⬆️ | deps | 의존성 업데이트 |
| 👷 | ci | CI, 배포 파이프라인 |
| 🤖 | ai | `CLAUDE.md`, `.claude/` |
| 🔥 | remove | 삭제 |

범위: `worker`, `client`, `booking`, `inquiry`, `admin`, `3d`, `ui`, `db`, `ci`, `github`.

- 커밋 하나에 한 가지 변경.
- 작성자는 사람(레포 git 설정), AI는 본문 끝에 `Co-Authored-By`로.

## 브랜치와 PR

- 브랜치 이름: `feat/<짧은-설명>`, `fix/…`, `docs/…`, `chore/…`. main에서 갈라져 PR로 돌아온다.
- **AI는 main에 직접 올리지 않고, PR을 병합하지 않는다.** 병합은 사람이 한다 (ADR 0019).
- PR 본문은 `.github/pull_request_template.md`를 채운다. **AI 활용** 칸(누가 계획·구현·리뷰했는지, 받아들인/거절한 AI 리뷰, 사람이 직접 확인한 것)과 **DB 변경** 칸을 비우지 않는다.
- PR은 관련 이슈를 `Closes #번호`로 연결한다. 작게 나눈다 (리뷰하기 쉬운 크기).
