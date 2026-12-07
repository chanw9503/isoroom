# 034. 화면 공용 코드는 src/client/shared, 사진은 public

- 상태: 채택
- 날짜: 2026-12-07

## 맥락

화면 공용 코드가 `components/ui`, `components/common`, `hooks`, `lib` 네 곳에 흩어져 있어, 기능 폴더(`features/`)와 나란히 있으면 무엇이 공용인지 한눈에 안 보였다. 손으로 그린 아이콘은 쓰는 기능 파일 안에 묻혀 있었고, 사진은 기능 폴더 안 `assets/`에 있었다.

## 결정

- 화면 공용 코드를 `src/client/shared/` 한 곳에 모은다: `ui/`(shadcn 원본), `components/`(공용 조합), `hooks/`, `lib/`, `icons/`(직접 그린 SVG 아이콘, 아이콘 하나에 파일 하나).
- `src/shared/`(화면·서버가 같이 쓰는 순수 코드)는 그대로 둔다. 이름은 같지만 위치로 구분한다: `@shared/…` = 화면·서버 공통, `@client/shared/…` = 화면 공통.
- `src/client/shared/`는 `features`, `routes`, `three`를 가져오지 않는다 (린트 `isoroom/import-boundaries`).
- `src/client` 바로 아래 폴더는 `api`, `features`, `routes`, `shared`, `stores`, `styles`, `test`, `three`만 둔다. 다른 폴더(옛 `components/`, `hooks/`, `lib/` 등)를 다시 만들면 `scripts/client-folders.test.ts`가 막는다.
- 사진은 `public/images/<묶음>/`에 두고 `/images/…` 주소로 쓴다. 주소 오타는 빌드가 못 잡으므로 `scripts/public-images.test.ts`가 파일이 있는지 확인한다.
- `api/`, `stores/`, `three/`, `routes/`, `features/`는 그대로 둔다. ADR 0011의 3단(ui / 공용 조합 / 기능)도 그대로다.

## 검토한 대안

- `src/client/common/`: 이름 충돌은 없지만, 이미 `components/common`(공용 조합)이라는 말을 쓰고 있어 오히려 헷갈린다.
- 사진을 지금처럼 import: 파일 이름에 해시가 붙어 캐시 걱정이 없지만, 사진이 기능 코드 사이에 섞인다.

## 결과

- 공용인지 아닌지가 폴더 하나로 보인다. 공용 코드를 고치면 어디에 영향이 가는지 찾기 쉽다.
- 사진은 파일 이름에 해시가 붙지 않는다. **사진을 바꿀 때는 파일 이름도 바꾼다** (예: `hall-2.webp`), 그래야 휴대폰에 남은 옛 사진이 안 보인다.
