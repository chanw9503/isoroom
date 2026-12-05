---
paths:
  - "src/client/three/**"
  - "src/client/features/floor-view/**"
  - "src/client/features/room-view/**"
---

# 3D 규칙 (React Three Fiber)

설계와 성능 예산: `docs/architecture/3d.md` · 결정: `docs/adr/0014-r3f-webgl2.md`, `0015-procedural-3d.md`

## 지켜야 할 것

- 버전: R3F 9.8 / drei 10.7 / three r187, WebGL2. v10·WebGPU는 쓰지 않는다.
- **캔버스는 앱에 하나.** 라우트로 key를 주거나 다시 만들지 않는다 (iOS 메모리 누수). 안 보일 때는 CSS로 숨기고 `frameloop="never"`.
- `frameloop="demand"`. 바뀔 때만 `invalidate()`.
- 기기 등급(저/중/고)은 캔버스를 만들기 **전에** 정한다. 저·중은 `antialias: false`, dpr 1~1.5. 실행 중에는 화질을 낮추기만 한다.
- 프레임 측정은 직접 만든 샘플러로 (drei `PerformanceMonitor`는 demand 모드에서 오작동). 33ms 근처에 몰린 값은 저전력 모드 제한이므로 성능 저하로 보지 않는다.
- 방은 `seed/*.json` 데이터로 코드가 만든다. 업체마다 컴포넌트를 새로 만들지 않는다.
- 재질은 `three/materials.ts`의 공용 재질만. 메시마다 새 재질을 만들지 않는다.
- 반복되는 물건(의자, 보면대)은 `Instances`, 움직이지 않는 물건은 방 단위로 합친다.
- 캔버스로 그린 텍스처 금지 (iOS 캔버스 메모리 제한). 작은 WebP 이미지나 단색.
- 조명은 기본 1~2개, 실시간 그림자 없음.
- 방 상태 색은 방마다 바닥판 메시 + 공용 재질 3개를 바꿔 끼운다. 커스텀 셰이더를 쓰지 않는다.
- 누르기 판정은 보이지 않는 단순한 상자(`hit` 메시)에만 핸들러를 단다. `e.delta > 8`이면 탭이 아니라 드래그.
- 3D 안에 글자를 넣지 않는다. 이름표는 HTML로.
- 연주하는 사람은 뼈대(SkinnedMesh) 없이 자세 2~3개를 오가는 방식. 15fps로 10초만 움직이고 멈춘다. 고사양만 계속, `prefers-reduced-motion`이면 정지.
- 디코더는 우리 서버에 둔다 (Meshopt만, Draco 끔). 외부 CDN을 부르지 않는다.

## 깨짐 대응

- `webglcontextlost` → 2D 평면도로 전환. 복구되면 `invalidate()`. 3초 안에 복구되지 않거나 두 번째면 그 방문 동안 2D.
- 3D가 10초 안에 안 뜨면 2D 유지.
- 3D 에러는 위젯 에러 경계가 받아 2D로 바꾼다. 예약은 2D로 끝까지 가능해야 한다.

## 금지

- `useFrame` 안에서 `setState`, 객체 생성(`new Vector3()` 등), `clone()`
- 매 프레임 Zustand 구독 (필요하면 `getState()`로 읽기)
- 성능 예산을 넘기는 변경 (PR에 측정값을 적는다)
