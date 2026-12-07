---
paths:
  - "src/client/three/**"
  - "src/client/features/floor-view/**"
  - "src/client/features/room-view/**"
  - "src/client/routes/**"
  - "seed/**"
---

# 3D 규칙 (React Three Fiber)

설계와 성능 예산의 원본: `docs/architecture/3d.md` · 결정: `docs/adr/0014-r3f-webgl2.md`, `0015-procedural-3d.md`, `0029-procedural-furniture-and-people.md`

## 지켜야 할 것

- 버전: R3F 9.8 / drei 10.7 / three r187, WebGL2. v10·WebGPU는 쓰지 않는다.
- **캔버스는 앱에 하나**, 손님 레이아웃에서 `lazy()`로 불러온다. 라우트로 key를 주거나 다시 만들지 않는다 (iOS 메모리 누수). 안 보일 때는 CSS로 숨기고 `frameloop="never"`.
- `frameloop="demand"`. 바뀔 때만 `invalidate()`.
- 기기 등급(저/중/고)은 캔버스를 만들기 **전에** 정한다. 저사양은 `antialias: false`·dpr 1.5까지, 중간·고사양은 `antialias: true`·dpr 2까지, 그리는 점은 60만 이하 (`capDprForSize`, ADR 36). 실행 중에는 화질을 낮추기만 한다.
- 프레임 측정은 직접 만든 측정기로 (drei `PerformanceMonitor`는 demand 모드에서 오작동). 연속으로 그린 장만 잰다. 저전력 모드는 회전 중 값이 아니라 쉬는 동안의 화면 간격으로 따로 판단한다 (느린 기기도 33ms 근처에 몰리므로 그것만으로 단정하지 않음).
- 방은 `seed/*.json` 데이터로 코드가 만든다. 업체마다 컴포넌트를 새로 만들지 않는다. 가구·악기·사람도 코드로 그린다 (ADR 29, 모델 파일 없음).
- 재질은 `three/materials.ts`의 공용 재질만. 반복되는 물건은 `Instances`, 움직이지 않는 물건은 방 단위로 합친다.
- 캔버스로 그린 텍스처 금지 (iOS 캔버스 메모리 제한). 작은 WebP 이미지나 단색.
- 조명은 기본 1~2개, 실시간 그림자 없음.
- 방 상태는 바닥 색이 아니라 HTML 안내와 연주하는 사람 모형으로 보여 준다 (방 보기에는 방이 하나). 커스텀 셰이더를 쓰지 않는다.
- 누르기 판정은 보이지 않는 단순한 상자(`hit` 메시)에만 핸들러를 단다. `e.delta > 8`이면 탭이 아님.
- 터치: 한 손가락을 옆으로 밀면 회전, 위아래는 페이지 스크롤(`touch-action: pan-y`). 폰은 위아래 각도 고정, 두 손가락은 당겨 보기 (ADR 36).
- 3D 코드는 층 지도에서 쉬는 틈에 미리 받는다 (`three/preload-scene.ts`). 데이터 절약 모드·느린 회선·WebGL2 없음은 제외.
- 3D 안에 글자를 넣지 않는다. 이름표는 HTML로.
- 연주하는 사람은 뼈대(SkinnedMesh) 없이 자세 2~3개를 오가는 방식. 15fps로 10초만 움직이고 멈춘다. 고사양만 계속, `prefers-reduced-motion`이면 정지. 애니메이션 타이머는 `visibilitychange`와 `gl.isContextLost()`를 확인한다.
- 모델 파일을 쓰게 되면 디코더는 우리 서버에 둔다 (Meshopt만, Draco 끔). 외부 CDN을 부르지 않는다.

## 깨짐 대응

- `webglcontextlost` → 2D 평면도로 전환. 복구되면 `invalidate()`. 3초 안에 복구되지 않거나 두 번째면 그 방문 동안 2D.
- 3D가 10초 안에 안 뜨면 2D 유지.
- 3D 에러는 위젯 에러 경계가 받아 2D로 바꾼다. 예약은 2D로 끝까지 가능해야 한다.

## 금지

- `useFrame` 안에서 `setState`, 객체 생성(`new Vector3()` 등), `clone()`
- 매 프레임 Zustand 구독 (필요하면 `getState()`로 읽기)
- 성능 예산을 넘기는 변경. 측정은 `three/budgets.ts`와 성능 측정 에이전트가 하고, PR에는 결과만 붙인다.
