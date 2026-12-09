import { describe, expect, it } from 'vitest';

import { injectPrerendered, startModeFor } from './prerendered-root';

const TEMPLATE = `<!doctype html><html><head><title>t</title></head><body>
    <div id="root"></div>
    <script type="module" src="/assets/index.js"></script>
  </body></html>`;

describe('미리 그린 랜딩 넣기', () => {
  it('빌드된 페이지 틀의 #root 안에 넣고 미리 그린 표시를 단다', () => {
    // 실행
    const html = injectPrerendered(TEMPLATE, '<main>랜딩</main>');

    // 확인
    expect(html).toContain('<div id="root" data-prerendered="landing"><main>랜딩</main></div>');
    expect(html).toContain('<script type="module" src="/assets/index.js"></script>');
  });

  it('틀에서 #root를 못 찾으면 멈춘다', () => {
    expect(() => injectPrerendered('<html><body></body></html>', '<main />')).toThrow(
      '<div id="root"></div>',
    );
  });
});

describe('화면 시작 방법 (startModeFor)', () => {
  function rootWith(prerendered: boolean) {
    const root = document.createElement('div');
    if (prerendered) {
      root.dataset.prerendered = 'landing';
      root.innerHTML = '<main>랜딩</main>';
    }
    return root;
  }

  it('미리 그린 표시가 있고 랜딩에 도착하면 이어받는다', () => {
    expect(startModeFor(rootWith(true), '/')).toBe('hydrate');
  });

  it('미리 그린 표시가 있어도 다른 주소로 옮겨 갔으면 새로 그린다', () => {
    expect(startModeFor(rootWith(true), '/rooms')).toBe('render');
  });

  it('미리 그린 표시가 없으면 새로 그린다', () => {
    expect(startModeFor(rootWith(false), '/')).toBe('render');
  });
});
