/**
 * 기기 등급(저·중·고)과 등급별 화질. 3D 캔버스를 만들기 **전에** 정한다 (docs/architecture/3d.md).
 * 실행 중에는 화질을 낮추기만 한다 (frame-meter.ts의 nextDpr).
 */

export type DeviceTier = 'low' | 'mid' | 'high';

export type DeviceInfo = {
  /** WebGL이 알려 주는 GPU 이름. 브라우저가 숨기면 null */
  gpu: string | null;
  /** navigator.deviceMemory (GB, 크롬 계열만) */
  memoryGb: number | undefined;
  /** navigator.hardwareConcurrency */
  cores: number | undefined;
  /** 손가락이 주 입력인 기기 (`pointer: coarse`) */
  isCoarsePointer: boolean;
};

export type DeviceSupport = { webgl2: boolean; saveData: boolean };

const LOW_MEMORY_GB = 2;
const LOW_CORES = 4;
/** 저가 폰 GPU, 오래된 내장 그래픽, 소프트웨어 렌더러 */
const WEAK_GPU =
  /mali-(?:[gt]?[0-9]{1,2}\b|4|t)|adreno \(tm\) [1-5]\d{2}\b|powervr|swiftshader|llvmpipe|software|intel\(r\) hd graphics [2-5]\d{2}\b/i;
/** 마우스로 쓰는 데스크톱의 외장·최신 내장 GPU */
const DESKTOP_GPU = /nvidia|geforce|radeon|apple m\d|intel.*(?:iris xe|arc)/i;

export function decideTier(info: DeviceInfo): DeviceTier {
  const isLowMemory = info.memoryGb !== undefined && info.memoryGb <= LOW_MEMORY_GB;
  const isFewCores = info.cores !== undefined && info.cores <= LOW_CORES;
  const isWeakGpu = info.gpu !== null && WEAK_GPU.test(info.gpu);
  if (isLowMemory || isFewCores || isWeakGpu) return 'low';

  const isDesktopGpu = info.gpu !== null && DESKTOP_GPU.test(info.gpu);
  if (isDesktopGpu && !info.isCoarsePointer) return 'high';
  return 'mid';
}

export type RenderSettings = { antialias: boolean; dpr: number };

const MAX_DPR: Record<DeviceTier, number> = { low: 1.5, mid: 2, high: 2 };

/** 등급별 화질 (ADR 35). 저사양만 테두리 부드럽게 하기를 끄고 배율 1.5까지, 나머지는 켜고 2까지 */
export function renderSettings(tier: DeviceTier, devicePixelRatio: number): RenderSettings {
  return {
    antialias: tier !== 'low',
    dpr: Math.max(1, Math.min(devicePixelRatio, MAX_DPR[tier])),
  };
}

type NavigatorWithHints = Navigator & {
  deviceMemory?: number;
  connection?: { saveData?: boolean; effectiveType?: string };
};

/** 브라우저가 알려 주는 회선 정보. 데이터 절약 모드와 회선 종류(크롬 계열만) */
export function readConnection(): { saveData: boolean; effectiveType: string | undefined } {
  const connection = (navigator as NavigatorWithHints).connection;
  return { saveData: connection?.saveData === true, effectiveType: connection?.effectiveType };
}

/** 손가락이 주 입력인 기기인지 (`pointer: coarse`) */
export function isCoarsePointer(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
}

/**
 * 이 기기가 3D를 쓸 수 있는지와 기기 정보를 잰다. 잠깐 WebGL2 문맥을 만들었다가 바로 놓는다.
 * 테스트 환경(jsdom)처럼 WebGL2가 없으면 문맥을 만들지 않는다.
 */
export function probeDevice(): { support: DeviceSupport; info: DeviceInfo } {
  const nav = navigator as NavigatorWithHints;
  const { saveData } = readConnection();
  const info: DeviceInfo = {
    gpu: null,
    memoryGb: nav.deviceMemory,
    cores: nav.hardwareConcurrency || undefined,
    isCoarsePointer: isCoarsePointer(),
  };
  if (typeof WebGL2RenderingContext === 'undefined') {
    return { support: { webgl2: false, saveData }, info };
  }
  const gl = document.createElement('canvas').getContext('webgl2') as WebGL2RenderingContext | null;
  if (!gl) return { support: { webgl2: false, saveData }, info };

  const debug = gl.getExtension('WEBGL_debug_renderer_info');
  const renderer: unknown = debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : null;
  info.gpu = typeof renderer === 'string' ? renderer : null;
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return { support: { webgl2: true, saveData }, info };
}

/** 그리는 점(가로×세로×배율²) 상한. 중간 등급 GPU 메모리 예산 안에 들게 (ADR 35) */
const MAX_DRAW_PIXELS = 600_000;

/** 캔버스가 넓으면(가로 폰, 태블릿) 그리는 점 수가 상한을 넘지 않게 배율을 낮춘다. 1 아래로는 내리지 않는다 */
export function capDprForSize(dpr: number, width: number, height: number): number {
  const area = Math.max(1, width * height);
  return Math.max(1, Math.min(dpr, Math.sqrt(MAX_DRAW_PIXELS / area)));
}
