import { describe, expect, it } from 'vitest';

import { firstScreenFiles, findThreeInFirstScreen } from './check-first-screen-bundle';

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
