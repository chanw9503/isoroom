import { describe, expect, it } from 'vitest';

import { capDprForSize, decideTier, renderSettings, type DeviceInfo } from './device-tier';

const PHONE: DeviceInfo = {
  gpu: 'Apple GPU',
  memoryGb: undefined,
  cores: 6,
  isCoarsePointer: true,
};
const DESKTOP: DeviceInfo = {
  gpu: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)',
  memoryGb: 8,
  cores: 12,
  isCoarsePointer: false,
};

describe('기기 등급', () => {
  describe('약한 기기면', () => {
    it('메모리가 2GB 이하면 저사양이다', () => {
      // 준비
      const info = { ...PHONE, gpu: 'Adreno (TM) 710', memoryGb: 2 };

      // 실행
      const tier = decideTier(info);

      // 확인
      expect(tier).toBe('low');
    });

    it('코어가 4개 이하면 저사양이다', () => {
      // 준비
      const info = { ...PHONE, gpu: 'Adreno (TM) 710', memoryGb: 4, cores: 4 };

      // 실행
      const tier = decideTier(info);

      // 확인
      expect(tier).toBe('low');
    });

    it('Mali-G52 같은 약한 GPU 이름이면 저사양이다', () => {
      // 준비
      const info = { ...PHONE, gpu: 'Mali-G52 MC2', memoryGb: 4, cores: 8 };

      // 실행
      const tier = decideTier(info);

      // 확인
      expect(tier).toBe('low');
    });

    it('소프트웨어 렌더러(SwiftShader)면 저사양이다', () => {
      // 준비
      const info = { ...DESKTOP, gpu: 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device))' };

      // 실행
      const tier = decideTier(info);

      // 확인
      expect(tier).toBe('low');
    });
  });

  describe('보통 기기면', () => {
    it('이름으로 성능을 알 수 없는 폰 GPU는 중간이다', () => {
      // 준비 · 실행
      const tier = decideTier(PHONE);

      // 확인
      expect(tier).toBe('mid');
    });

    it('데스크톱 GPU라도 터치 기기면 중간이다', () => {
      // 준비
      const info = { ...DESKTOP, isCoarsePointer: true };

      // 실행
      const tier = decideTier(info);

      // 확인
      expect(tier).toBe('mid');
    });
  });

  it('마우스를 쓰는 데스크톱 GPU면 고사양이다', () => {
    // 준비 · 실행
    const tier = decideTier(DESKTOP);

    // 확인
    expect(tier).toBe('high');
  });
});

describe('등급별 화질', () => {
  it('저사양은 테두리 부드럽게 하기를 끄고 해상도 배율을 1.5 이하로 둔다 (ADR 35)', () => {
    // 준비 · 실행
    const settings = renderSettings('low', 3);

    // 확인
    expect(settings).toEqual({ antialias: false, dpr: 1.5 });
  });

  it('중간은 폰 화면에서 선이 깨져 보이지 않게 테두리 부드럽게 하기를 켜고 해상도 배율을 2 이하로 둔다 (ADR 35)', () => {
    // 준비 · 실행
    const settings = renderSettings('mid', 3);

    // 확인
    expect(settings).toEqual({ antialias: true, dpr: 2 });
  });

  it('고사양은 테두리 부드럽게 하기를 켜고 해상도 배율을 2 이하로 둔다', () => {
    // 준비 · 실행
    const settings = renderSettings('high', 3);

    // 확인
    expect(settings).toEqual({ antialias: true, dpr: 2 });
  });

  it('화면 배율이 낮은 기기는 그 배율을 넘지 않는다', () => {
    // 준비 · 실행
    const settings = renderSettings('high', 1);

    // 확인
    expect(settings.dpr).toBe(1);
  });
});

describe('캔버스 크기에 따른 해상도 배율 상한', () => {
  it('세로 폰의 방 그림은 배율 2를 그대로 쓴다', () => {
    // 실행·확인
    expect(capDprForSize(2, 390, 288)).toBe(2);
  });

  it('가로로 돌린 폰처럼 캔버스가 넓으면 그리는 점 수가 상한을 넘지 않게 배율을 낮춘다', () => {
    // 실행
    const dpr = capDprForSize(2, 844, 288);

    // 확인
    expect(dpr).toBeLessThan(2);
    expect(844 * dpr * 288 * dpr).toBeLessThanOrEqual(600_000);
  });

  it('아무리 커도 배율 1 아래로는 내리지 않는다', () => {
    // 실행·확인
    expect(capDprForSize(2, 2560, 1440)).toBe(1);
  });
});
