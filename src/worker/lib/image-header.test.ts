import { describe, expect, it } from 'vitest';

import { readImageHeader } from './image-header';

/** 글자를 바이트로 (RIFF·WEBP 같은 이름표) */
const ascii = (text: string) => [...text].map((ch) => ch.charCodeAt(0));
const u16le = (n: number) => [n & 0xff, (n >> 8) & 0xff];
const u24le = (n: number) => [n & 0xff, (n >> 8) & 0xff, (n >> 16) & 0xff];
const u32le = (n: number) => [...u16le(n & 0xffff), ...u16le(n >>> 16)];
const u16be = (n: number) => [(n >> 8) & 0xff, n & 0xff];
const zeros = (length: number) => Array.from({ length }, () => 0);

/** WebP 파일 머리: RIFF 크기 + WEBP + 첫 조각 */
function webp(chunk: string, data: number[]): Uint8Array {
  const body = [...ascii('WEBP'), ...ascii(chunk), ...u32le(data.length), ...data];
  return Uint8Array.from([...ascii('RIFF'), ...u32le(body.length), ...body]);
}

/** 손실 압축 WebP (VP8): 프레임 태그 3바이트, 시작 코드, 가로·세로 14비트 */
const vp8 = (w: number, h: number) =>
  webp('VP8 ', [0x30, 0x01, 0x00, 0x9d, 0x01, 0x2a, ...u16le(w), ...u16le(h), 0, 0]);

/** 무손실 WebP (VP8L): 서명 0x2F, (가로-1)과 (세로-1)을 14비트씩 */
function vp8l(w: number, h: number): Uint8Array {
  const bits = (w - 1) | ((h - 1) << 14);
  return webp('VP8L', [0x2f, ...u32le(bits), 0, 0]);
}

/** 확장 WebP (VP8X): 표시 4바이트, (가로-1)과 (세로-1)을 24비트씩 */
const vp8x = (w: number, h: number) =>
  webp('VP8X', [0x10, 0, 0, 0, ...u24le(w - 1), ...u24le(h - 1)]);

/** JPEG: 시작 표시, 앞에 APP0 조각 하나, 그다음 크기를 담은 SOF 조각 */
function jpeg(w: number, h: number, sof = 0xc0): Uint8Array {
  const app0 = [0xff, 0xe0, ...u16be(16), ...ascii('JFIF'), 0, 1, 1, 0, 0, 1, 0, 1, 0, 0];
  const frame = [0xff, sof, ...u16be(17), 8, ...u16be(h), ...u16be(w), 3];
  return Uint8Array.from([0xff, 0xd8, ...app0, ...frame, ...zeros(9)]);
}

describe('사진 파일 머리 읽기', () => {
  it('손실 압축 WebP(VP8)의 형식과 가로·세로를 읽는다', () => {
    expect(readImageHeader(vp8(1280, 960))).toEqual({ format: 'webp', width: 1280, height: 960 });
  });

  it('무손실 WebP(VP8L)의 형식과 가로·세로를 읽는다', () => {
    expect(readImageHeader(vp8l(640, 480))).toEqual({ format: 'webp', width: 640, height: 480 });
  });

  it('확장 WebP(VP8X)의 형식과 가로·세로를 읽는다', () => {
    expect(readImageHeader(vp8x(1920, 1440))).toEqual({
      format: 'webp',
      width: 1920,
      height: 1440,
    });
  });

  it('JPEG는 앞 조각을 건너뛰고 크기 조각에서 가로·세로를 읽는다', () => {
    expect(readImageHeader(jpeg(1280, 960))).toEqual({ format: 'jpeg', width: 1280, height: 960 });
  });

  it('점진적 JPEG(SOF2)도 읽는다', () => {
    expect(readImageHeader(jpeg(640, 480, 0xc2))).toEqual({
      format: 'jpeg',
      width: 640,
      height: 480,
    });
  });

  it('PNG는 알 수 없음(null)으로 돌려준다', () => {
    // 준비
    const png = Uint8Array.from([0x89, ...ascii('PNG'), 0x0d, 0x0a, 0x1a, 0x0a, ...zeros(24)]);

    // 실행·확인
    expect(readImageHeader(png)).toBeNull();
  });

  it('중간에 잘린 파일은 알 수 없음(null)으로 돌려준다', () => {
    expect(readImageHeader(vp8(1280, 960).slice(0, 24))).toBeNull();
    expect(readImageHeader(jpeg(1280, 960).slice(0, 22))).toBeNull();
    expect(readImageHeader(new Uint8Array())).toBeNull();
  });

  it('VP8 시작 코드가 틀린 WebP는 알 수 없음(null)으로 돌려준다', () => {
    // 준비
    const broken = vp8(1280, 960);
    broken[23] = 0;

    // 실행·확인
    expect(readImageHeader(broken)).toBeNull();
  });
});
