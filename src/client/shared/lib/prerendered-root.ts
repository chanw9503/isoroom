/**
 * 빌드 때 미리 그린 랜딩(ADR 42)을 페이지 틀에 넣고, 브라우저가 그것을 이어받을지 정한다.
 * React 없는 순수 함수라 화면 묶음과 빌드 스크립트가 함께 쓴다.
 */
const PRERENDERED_LANDING = 'landing';
const EMPTY_ROOT = '<div id="root"></div>';

/** 빌드된 index.html 틀의 빈 #root 안에 미리 그린 HTML을 넣고 표시를 단다 */
export function injectPrerendered(template: string, appHtml: string): string {
  if (!template.includes(EMPTY_ROOT)) {
    throw new Error(`페이지 틀에서 ${EMPTY_ROOT}를 찾지 못했습니다`);
  }
  // 함수로 넘겨 HTML 안의 $& 같은 글자가 바꾸기 기호로 읽히지 않게 한다
  return template.replace(
    EMPTY_ROOT,
    () => `<div id="root" data-prerendered="${PRERENDERED_LANDING}">${appHtml}</div>`,
  );
}

/** #root에 빌드 때 미리 그린 랜딩이 들어 있는지 */
export function isPrerendered(root: HTMLElement): boolean {
  return root.dataset.prerendered === PRERENDERED_LANDING;
}

/**
 * 미리 그린 랜딩을 이어받을지(hydrate), 비우고 새로 그릴지(render).
 * 옛 주소(`/?date=…`)처럼 라우터가 다른 페이지로 옮겨 갔으면 미리 그린 화면과 맞지 않으니 새로 그린다.
 */
export function startModeFor(root: HTMLElement, pathname: string): 'hydrate' | 'render' {
  return isPrerendered(root) && pathname === '/' ? 'hydrate' : 'render';
}
