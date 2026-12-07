---
name: new-component
description: 화면 컴포넌트를 새로 만들 때 쓴다. 어느 층(routes, features, shared/components, shared/ui)에 둘지 정하고 파일·Props·테스트 뼈대를 만든다.
argument-hint: <컴포넌트 이름과 하는 일>
---

# 새 컴포넌트 만들기

기준: `.claude/rules/frontend-components.md`, `.claude/rules/data-fetching.md`, `.claude/rules/testing.md`

1. **층 정하기**: 아래 순서로 묻고 처음 "예"인 곳에 둔다. 판단 근거를 한 줄로 사용자에게 알린다.
   - 주소·데이터 미리 불러오기·기능 조립이 필요한가 → `src/client/routes/`
   - 한 기능 안에서만 쓰는가 → `src/client/features/<기능>/components/`
   - 두 기능 이상이 같은 조합을 쓰는가 → `src/client/shared/components/`
   - 직접 그린 SVG 아이콘인가 → `src/client/shared/icons/<이름>-icon.tsx` (`icon-base.ts` 틀 사용, 한 기능만 써도 여기)
   - 두 기능 이상이 쓰는 React 훅·순수 함수인가 → `src/client/shared/hooks/`, `src/client/shared/lib/`
   - shadcn 원본 부품인가 → `pnpm dlx shadcn@4.24 add <이름>` (직접 만들지 않는다). 부품 고르기·조합·폼 규칙은 `.claude/skills/shadcn/SKILL.md`
2. **이름**: 파일 kebab-case, 컴포넌트 PascalCase. 모바일·PC 구조가 크게 다를 때만 `-mobile`·`-desktop`으로 나눈다 (규칙 문서의 대상 목록 안에서만).
3. **Props**: 다른 기능의 컴포넌트가 필요하면 가져오지 말고 자리(props)로 받는다. 색은 `tokens.css` 이름만 쓴다.
4. **데이터**: 서버 데이터는 `queryOptions` 팩토리로만. 새 팩토리는 그 기능의 `api/`에, 두 번째 기능이 쓰게 되면 `src/client/api/queries/`로 옮긴다.
5. **테스트 먼저**: 동작(입력, 에러 코드별 처리, 버튼 상태)이 있으면 테스트 목록을 먼저 쓰고 `✅ test` 커밋 → 구현. 화면 배치·색은 테스트하지 않는다.
6. **확인**: `pnpm lint` (가져오기 방향 규칙), 모바일·PC 화면.
