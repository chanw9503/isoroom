/** 파일 앞부분에서 읽은 사진 형식과 크기 (픽셀) */
export type ImageHeader = { format: 'webp' | 'jpeg'; width: number; height: number };

const u16le = (b: Uint8Array, at: number) => b[at]! | (b[at + 1]! << 8);
const u24le = (b: Uint8Array, at: number) => u16le(b, at) | (b[at + 2]! << 16);
const u16be = (b: Uint8Array, at: number) => (b[at]! << 8) | b[at + 1]!;

function isAscii(b: Uint8Array, at: number, text: string): boolean {
  for (let i = 0; i < text.length; i += 1) {
    if (b[at + i] !== text.charCodeAt(i)) return false;
  }
  return true;
}

/** WebP: RIFF····WEBP 뒤 첫 조각(VP8·VP8L·VP8X)에서 크기를 읽는다 */
function readWebp(b: Uint8Array): ImageHeader | null {
  const data = 20;
  let size: { width: number; height: number } | null = null;
  if (isAscii(b, 12, 'VP8 ') && b.length >= data + 10) {
    // 시작 코드 9D 01 2A 뒤에 가로·세로 14비트 (위 2비트는 배율)
    if (b[data + 3] !== 0x9d || b[data + 4] !== 0x01 || b[data + 5] !== 0x2a) return null;
    size = { width: u16le(b, data + 6) & 0x3fff, height: u16le(b, data + 8) & 0x3fff };
  } else if (isAscii(b, 12, 'VP8L') && b.length >= data + 5) {
    if (b[data] !== 0x2f) return null;
    const bits = u16le(b, data + 1) | (u16le(b, data + 3) << 16);
    size = { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
  } else if (isAscii(b, 12, 'VP8X') && b.length >= data + 10) {
    size = { width: u24le(b, data + 4) + 1, height: u24le(b, data + 7) + 1 };
  }
  return size ? { format: 'webp', ...size } : null;
}

/** 크기를 담은 JPEG 조각(SOF). C4(허프만)·C8·CC(산술 부호)는 크기 조각이 아니다 */
const isSofMarker = (m: number) => m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc;

/** JPEG: FF D8 뒤 조각들을 건너뛰며 SOF 조각에서 세로·가로를 읽는다 */
function readJpeg(b: Uint8Array): ImageHeader | null {
  let at = 2;
  while (at + 9 <= b.length) {
    if (b[at] !== 0xff) return null;
    const marker = b[at + 1]!;
    if (isSofMarker(marker)) {
      return { format: 'jpeg', height: u16be(b, at + 5), width: u16be(b, at + 7) };
    }
    at += 2 + u16be(b, at + 2);
  }
  return null;
}

/**
 * 올라온 파일의 앞부분만 보고 형식과 가로·세로를 읽는다. 확장자·Content-Type은 믿지 않는다.
 * WebP·JPEG가 아니거나 잘린 파일이면 null.
 */
export function readImageHeader(bytes: Uint8Array): ImageHeader | null {
  if (isAscii(bytes, 0, 'RIFF') && isAscii(bytes, 8, 'WEBP')) return readWebp(bytes);
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return readJpeg(bytes);
  return null;
}
