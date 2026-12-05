---
paths:
  - "src/client/**"
---

# 화면 컴포넌트 규칙

토스 Frontend Fundamentals의 네 기준(가독성, 예측 가능성, 응집도, 결합도)을 따른다. 결정: `docs/adr/0011-component-structure.md`, `0016-responsive-frames.md`

## 폴더 3단

| 단계 | 위치 | 들어가는 것 |
| --- | --- | --- |
| 기본 부품 | `components/ui/` | shadcn이 만든 원본. 직접 수정은 최소한 |
| 공용 조합 | `components/common/` | 두 기능 이상에서 쓰는 조합 (`responsive-dialog`, `status-badge`) |
| 기능 | `features/<기능>/` | `components/`, `hooks/`, `api/`, `utils/`, `constants.ts` |

- 처음엔 기능 폴더에 만들고, 두 번째 기능에서 쓰게 될 때 `common/`으로 올린다.
- **기능끼리 import 금지** (린트가 막음). 다른 기능의 컴포넌트가 필요하면 페이지(`routes/`)가 조립하고 자리(props)로 넘긴다. 같은 기능 안의 컴포넌트는 직접 쓴다.
- `hooks/`: React 상태·효과를 쓰는 것 (`use-` 로 시작). `lib/`: React 없는 순수 함수. 예약 규칙은 화면에 두지 않는다 (`shared/` 또는 서버).
- 3D 코드는 `three/`에만. `features/admin`은 `three/`를 import하지 않는다.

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

- 화면 폭(`lg` 1024px), 입력 방식(`hover`, `pointer` 미디어쿼리), 기기 성능(3D 화질 단계)을 따로 판단한다. User-Agent로 기기를 맞히지 않는다.
- 구조가 다른 곳만 `-desktop` / `-mobile` 파일로 나눈다: 층 보기, 방 보기, 날짜 선택, 관리자 시간표, 관리자 전체 틀. 나머지는 Tailwind `lg:`.
- 틀 파일에는 배치만. 로직·API 호출·규칙을 넣지 않는다. 보이는 쪽만 그린다 (숨긴 채 둘 다 그리지 않음).
- 3D 캔버스는 앱에 하나. 각 틀은 `<SceneSlot />` 자리만 둔다.
- 터치 영역 44px 이상. 화면 높이는 `dvh`.

## 디자인

- shadcn/ui(Base UI) + `styles/tokens.css`의 색·상태 색·글꼴(Pretendard). 색을 코드에 직접 쓰지 않는다.
- 로딩, 비어 있음, 에러는 각각 다른 화면으로.
