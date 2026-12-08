/**
 * 방 사진 올리기 테스트용 가짜 사진 파일. 머리(WebP VP8·JPEG SOF)만 진짜 모양이고 나머지는 0으로 채운다.
 * 서버는 머리와 파일 크기만 보므로 실제 그림일 필요가 없다.
 */
import { PHOTO_WIDTHS, photoHeightOf, type PhotoWidth } from '@shared/constants/room-photos';

const u16le = (n: number) => [n & 0xff, (n >> 8) & 0xff];
const u32le = (n: number) => [...u16le(n & 0xffff), ...u16le(n >>> 16)];
const u16be = (n: number) => [(n >> 8) & 0xff, n & 0xff];
const ascii = (text: string) => [...text].map((ch) => ch.charCodeAt(0));

/** 가로·세로가 정해진 WebP 파일. bytes만큼 뒤를 채운다 */
export function fakeWebp(width: number, height: number, bytes = 1024): Uint8Array {
  const frame = [0x30, 0x01, 0x00, 0x9d, 0x01, 0x2a, ...u16le(width), ...u16le(height)];
  const head = [...ascii('WEBP'), ...ascii('VP8 '), ...u32le(bytes), ...frame];
  const file = new Uint8Array(Math.max(bytes, head.length + 8));
  file.set([...ascii('RIFF'), ...u32le(file.length - 8), ...head]);
  return file;
}

/** 가로·세로가 정해진 JPEG 파일 */
export function fakeJpeg(width: number, height: number, bytes = 1024): Uint8Array {
  const file = new Uint8Array(bytes);
  file.set([0xff, 0xd8, 0xff, 0xc0, ...u16be(17), 8, ...u16be(height), ...u16be(width), 3]);
  return file;
}

/** 규격에 맞는 세 벌 (640·1280·1920, 4:3) */
export function photoSet(make = fakeWebp): Record<PhotoWidth, Uint8Array> {
  return Object.fromEntries(PHOTO_WIDTHS.map((w) => [w, make(w, photoHeightOf(w))])) as Record<
    PhotoWidth,
    Uint8Array
  >;
}
