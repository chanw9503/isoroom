---
paths:
  - "src/client/**"
---

# 화면 컴포넌트 규칙

토스 Frontend Fundamentals의 네 기준(가독성, 예측 가능성, 응집도, 결합도)을 따른다. 결정: `docs/adr/0011-component-structure.md`, `0016-responsive-frames.md`

## 폴더와 의존 방향

| 단계 | 위치 | 들어가는 것 |
| --- | --- | --- |
| 페이지 | `routes/` | 주소, 미리 불러오기, 기능 조립 |
| 기능 | `features/<기능>/` | `components/`, `hooks/`, `api/`, `utils/`, `constants.ts` |
| 공용 조합 | `shared/components/` | 두 기능 이상에서 쓰는 조합 (`responsive-dialog`, `status-badge`) |
| 기본 부품 | `shared/ui/` | shadcn이 만든 원본. 직접 수정은 최소한 |
| 공용 훅·함수 | `shared/hooks/`, `shared/lib/` | 두 기능 이상에서 쓰는 React 훅, React 없는 순수 함수 |
| 아이콘 | `shared/icons/` | 직접 그린 SVG 아이콘 (하나에 파일 하나, `icon-base.ts` 틀). 한 기능만 써도 처음부터 여기에 둔다 (승격 규칙의 예외). 흔한 아이콘은 `lucide-react` |
| 공용 데이터 | `api/queries/` | 여러 기능이 같이 쓰는 쿼리 (빈 시간, 방 목록) |

가져다 쓸 수 있는 방향 (린트로 검사):

| 여기서 | 가져올 수 있음 | 가져올 수 없음 |
| --- | --- | --- |
| `routes/` | 전부 | — |
| `features/A` | 자기 기능, `client/shared`, `api`, `stores`, `three`(손님 기능만), `src/shared` | 다른 `features/B` |
| `three/` | `api`, `stores`, `client/shared`, `src/shared` | `features`, `routes` |
| `client/shared/` | 서로, `api`, `stores`, `src/shared` | `features`, `routes`, `three` |

- `src/client` 바로 아래에는 `api`, `features`, `routes`, `shared`, `stores`, `styles`, `test`, `three`만 둔다. 다른 폴더를 만들면 `scripts/client-folders.test.ts`가 막는다.
- 처음엔 기능 폴더에 만들고, 두 번째 기능에서 쓰게 될 때 `shared/`(또는 `api/queries/`)로 올린다. 쿼리 팩토리를 복사하지 않는다.
- 다른 기능의 컴포넌트가 필요하면 페이지가 조립하고 자리(props)로 넘긴다. 같은 기능 안의 컴포넌트는 직접 쓴다.
- `shared/hooks/`: React 상태·효과 (`use-` 로 시작). `shared/lib/`: React 없는 순수 함수.
- `src/shared/`(`@shared`)는 화면·서버 공통, `src/client/shared/`(`@client/shared`)는 화면 공통이다 (ADR 0034).
- 사진은 `public/images/<묶음>/`에 두고 `/images/…` 주소로 쓴다. 사진을 바꿀 땐 파일 이름도 바꾼다 (캐시).
- 랜딩(`/`)은 빌드 때 미리 그린다 (ADR 42). 랜딩에 들어가는 컴포넌트는 그리는 중에 `window`·지금 시각·받아 온 데이터를 바로 읽지 않는다. 필요하면 `useHydrated()`가 true일 때만 쓴다.
- `features/admin`은 `three/`를 가져오지 않는다. 3D 캔버스(`AppCanvas`)는 **손님 레이아웃에서 `lazy()`로만** 불러온다 (관리자 화면이 3D 코드를 받지 않게).

## 이름

- 파일 `booking-sheet.tsx`, 컴포넌트 `BookingSheet`, Props `BookingSheetProps`(같은 파일), 훅 `useAvailableSlots`.
- 받는 이벤트 `onSelect`, 안에서 만드는 함수 `handleSelect`. boolean은 `is`/`has`/`can`.
- 생김새(`BottomPanel`)가 아니라 역할(`BookingSheet`)로 짓는다.

## 파일 나누기

- export 컴포넌트는 파일당 하나. 그것만 쓰는 작은 하위 컴포넌트는 같은 파일 아래에 둬도 된다.
- 함께 실행되지 않는 코드(예: 사용 중인 방 / 빈 방 패널)는 컴포넌트를 나눈다.
- 데이터 가져오기·계산은 훅으로, 컴포넌트는 그리기에 집중.
- 150줄쯤 넘으면 나눌지 본다. `index.ts` 재수출 파일은 만들지 않는다.
- 복잡한 조건과 숫자에는 이름을 붙인다 (`const isLastMinute = …`).
- props를 3단계 넘게 내려보내지 않는다 (조합이나 Zustand). 중복이 두 번일 때까지는 공통화하지 않는다.

## 모바일과 PC

- 화면 폭 기준은 `lg`(1024px) 하나. 1024px 미만(폰·태블릿)은 모바일 틀, 이상은 PC 틀.
- 입력 방식은 `hover`·`pointer` 미디어쿼리, 기기 성능은 3D 화질 단계로 따로 판단한다. User-Agent로 기기를 맞히지 않는다.
- 구조가 다른 곳만 `-desktop` / `-mobile` 파일: 층 보기, 방 보기, 날짜 선택, 관리자 시간표, 관리자 전체 틀. 나머지는 Tailwind `lg:`.
- 틀 파일에는 배치만. 로직·API 호출·규칙을 넣지 않는다. 보이는 쪽만 그린다.
- 3D는 각 틀의 `<SceneSlot />` 자리에 들어간다. 캔버스는 앱에 하나.
- 터치: 한 손가락은 페이지 스크롤, 두 손가락은 3D 회전. 터치 영역 44px 이상. 화면 높이는 `dvh`.

## 디자인

- shadcn/ui(Base UI) + `styles/tokens.css`의 색·상태 색·글꼴(Pretendard). 색을 코드에 직접 쓰지 않는다.
- 로딩, 비어 있음, 에러는 각각 다른 화면으로.
