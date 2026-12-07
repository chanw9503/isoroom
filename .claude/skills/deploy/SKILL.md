---
name: deploy
description: 운영 배포 전에 사람이 따라 하는 점검 목록. AI는 배포 명령을 실행하지 않는다.
disable-model-invocation: true
---

# 운영 배포 점검 (사람용)

배포·운영 DB·비밀값은 사람만 다룬다 (ADR 0019). Claude는 이 목록을 보여주고, 각 단계의 결과를 함께 확인하는 것까지만 한다. `wrangler deploy`, `--remote`, `wrangler secret`, `gh pr merge`는 실행하지 않는다 (권한 설정에서도 막혀 있다).

1. **PR 확인**: CI `검사`·`사용자 흐름` 통과, 미리보기 주소에서 폰·PC 확인, "AI 활용"·"DB 변경" 칸이 채워짐.
2. **DB 변경이 있으면 먼저**: PR의 "운영 적용 순서"가 "병합 전"이면 사람이 터미널에서 운영 D1에 마이그레이션을 적용한다. 적용 전 D1 Time Travel 복구 시점을 메모한다.
3. **비밀값**: 새 비밀값이 있으면 사람이 Cloudflare 대시보드나 `wrangler secret put`으로 등록한다. 파일에 쓰지 않는다.
4. **병합**: 사람이 PR을 병합한다. main에 들어가면 Workers Builds가 운영에 배포한다.
5. **배포 확인**: Cloudflare → isoroom → Deployments에서 빌드 성공, 운영 주소에서 `/api/health`와 첫 화면 확인.
   - Worker가 둘이다 (ADR 31): 손님 `isoroom`, 사장님 `isoroom-admin`(빌드 변수 `CLOUDFLARE_ENV=admin`). main 병합 한 번에 둘 다 다시 빌드되는지, 사장님 주소가 로그인 화면(Access)부터 뜨는지 본다.
6. **문제가 생기면**: Cloudflare에서 이전 버전으로 되돌린다. DB 되돌리기(Time Travel)는 사람이 판단한다.
