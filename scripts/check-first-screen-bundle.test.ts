import { describe, expect, it } from 'vitest';

import {
  adminFiles,
  findThreeInAdmin,
  firstScreenFiles,
  findThreeInFirstScreen,
} from './check-first-screen-bundle';

const INDEX_HTML = `<!doctype html><html><head>
<script type="module" crossorigin src="/assets/index-abc.js"></script>
<link rel="modulepreload" crossorigin href="/assets/vendor-def.js">
<link rel="stylesheet" crossorigin href="/assets/index-ghi.css">
</head><body><div id="root"></div></body></html>`;

describe('첫 화면 묶음 검사', () => {
  it('첫 화면이 바로 받는 JS는 진입 파일과 미리 받는 파일이다', () => {
    // 실행
    const files = firstScreenFiles(INDEX_HTML);

    // 확인
    expect(files).toEqual(['assets/index-abc.js', 'assets/vendor-def.js']);
  });

  it('첫 화면 JS에 three 코드가 없으면 통과한다', () => {
    // 준비
    const read = (file: string) => (file.includes('index') ? 'createRoot(...)' : 'React');

    // 실행
    const found = findThreeInFirstScreen(INDEX_HTML, read);

    // 확인
    expect(found).toEqual([]);
  });

  it('첫 화면 JS에 three 코드가 섞이면 그 파일을 알려 준다', () => {
    // 준비
    const read = (file: string) =>
      file.includes('vendor') ? 'console.warn("THREE.WebGLRenderer: Context Lost.")' : '';

    // 실행
    const found = findThreeInFirstScreen(INDEX_HTML, read);

    // 확인
    expect(found).toEqual(['assets/vendor-def.js']);
  });
});

describe('사장님 화면 묶음 검사', () => {
  /** 가짜 묶음: 사장님 틀 → 공용 → (따로 불러오는) 3D */
  const FILES: Record<string, string> = {
    'assets/admin-layout-a1.js': 'import{a}from"./shared-b2.js";import"./style-c3.js";',
    'assets/shared-b2.js': 'export const a=1;const lazy=()=>import("./scene-host-d4.js");',
    'assets/style-c3.js': '',
    'assets/scene-host-d4.js': 'console.warn("THREE.WebGLRenderer: Context Lost.")',
    'assets/index-e5.js': '',
  };
  const read = (file: string) => FILES[file] ?? '';

  it('사장님 묶음은 이름이 admin-로 시작하는 파일과 그 파일이 바로 가져오는 파일들이다', () => {
    // 실행
    const files = adminFiles(Object.keys(FILES), read);

    // 확인
    expect(files.toSorted()).toEqual([
      'assets/admin-layout-a1.js',
      'assets/shared-b2.js',
      'assets/style-c3.js',
    ]);
  });

  it('따로 불러오는 3D는 사장님 묶음이 아니라 통과한다', () => {
    // 실행 · 확인
    expect(findThreeInAdmin(Object.keys(FILES), read)).toEqual([]);
  });

  it('사장님 묶음이 바로 가져오는 파일에 three가 있으면 그 파일을 알려 준다', () => {
    // 준비
    const bad: Record<string, string> = { ...FILES, 'assets/style-c3.js': 'THREE.WebGLRenderer' };

    // 실행
    const found = findThreeInAdmin(Object.keys(bad), (file) => bad[file] ?? '');

    // 확인
    expect(found).toEqual(['assets/style-c3.js']);
  });
});
