import { existsSync, globSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(import.meta.dirname, '..');

/** 방 사진 크기 세 벌과 벌마다 파일 크기 상한 (계획: 2026-12-08-room-photos.md#사진-규격) */
const ROOM_PHOTO_LIMITS_KB = { 640: 80, 1280: 250, 1920: 450 } as const;

/** 화면 코드에 문자열로 적은 사진 주소('/images/…')를 모두 모은다 */
function imagePathsInClient({ withTests = true } = {}) {
  return globSync('src/client/**/*.{ts,tsx}', { cwd: ROOT })
    .filter((file) => withTests || !/\.test\.tsx?$/.test(file))
    .flatMap((file) =>
      [...readFileSync(join(ROOT, file), 'utf8').matchAll(/['"`](\/images\/[^'"`]+)['"`]/g)].map(
        ([, path]) => path ?? '',
      ),
    );
}

describe('public 사진', () => {
  it('화면 코드가 쓰는 사진 주소마다 public에 파일이 있다', () => {
    // 준비
    const paths = imagePathsInClient();

    // 확인 (주소 오타는 빌드·타입 검사가 못 잡고, 없는 주소는 index.html로 답해서 조용히 깨진다)
    expect(paths.length).toBeGreaterThan(0);
    expect(paths.filter((path) => !existsSync(join(ROOT, 'public', path)))).toEqual([]);
  });

  it('화면 코드가 쓰는 방 사진마다 640·1280·1920 세 벌이 public에 있다', () => {
    // 준비: 방 사진은 1280 주소 하나만 적고 나머지 두 벌은 이름 규칙으로 찾는다 (테스트 코드는 세 벌을 다 적으므로 뺀다)
    const roomPhotos = imagePathsInClient({ withTests: false }).filter((path) =>
      path.startsWith('/images/rooms/'),
    );

    // 실행
    const missing = roomPhotos.flatMap((path) =>
      Object.keys(ROOM_PHOTO_LIMITS_KB)
        .map((width) => path.replace(/-1280\.webp$/, `-${width}.webp`))
        .filter((variant) => !existsSync(join(ROOT, 'public', variant))),
    );

    // 확인
    expect(roomPhotos.length).toBeGreaterThan(0);
    expect(roomPhotos.every((path) => path.endsWith('-1280.webp'))).toBe(true);
    expect(missing).toEqual([]);
  });

  it('방 사진은 크기별 상한을 넘지 않는다', () => {
    // 준비
    const files = globSync('public/images/rooms/**/*.webp', { cwd: ROOT });

    // 실행
    const tooBig = files.filter((file) => {
      const width = Number(/-(\d+)\.webp$/.exec(file)?.[1]);
      const limitKb = ROOM_PHOTO_LIMITS_KB[width as keyof typeof ROOM_PHOTO_LIMITS_KB];
      return limitKb === undefined || statSync(join(ROOT, file)).size > limitKb * 1024;
    });

    // 확인
    expect(files.length).toBeGreaterThan(0);
    expect(tooBig).toEqual([]);
  });

  it('방 사진은 이름에 적은 가로 크기이고 4:3이다', () => {
    // 준비
    const files = globSync('public/images/rooms/**/*.webp', { cwd: ROOT });

    // 실행
    const wrong = files.filter((file) => {
      const width = Number(/-(\d+)\.webp$/.exec(file)?.[1]);
      const size = webpSize(readFileSync(join(ROOT, file)));
      return size.width !== width || size.height * 4 !== size.width * 3;
    });

    // 확인
    expect(files.length).toBeGreaterThan(0);
    expect(wrong).toEqual([]);
  });
});

/** WebP 머리(VP8 · VP8L · VP8X)에서 가로·세로 픽셀을 읽는다 */
function webpSize(bytes: Buffer) {
  const chunk = bytes.toString('ascii', 12, 16);
  if (chunk === 'VP8X') {
    return { width: bytes.readUIntLE(24, 3) + 1, height: bytes.readUIntLE(27, 3) + 1 };
  }
  if (chunk === 'VP8L') {
    const bits = bytes.readUInt32LE(21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  return { width: bytes.readUInt16LE(26) & 0x3fff, height: bytes.readUInt16LE(28) & 0x3fff };
}
