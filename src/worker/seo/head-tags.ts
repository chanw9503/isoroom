import { SITE_NAME, type PageMeta } from '@shared/seo/page-meta';

import { escapeHtml } from './escape';

/** 링크 미리보기(카카오톡·인스타그램·검색) 대표 그림. 1200×630 */
export const OG_IMAGE_PATH = '/images/og/default.jpg';

type HeadInput = { meta: PageMeta; origin: string; pathname: string; withBusiness: boolean };

/** <head>에 더할 설명·미리보기·대표 주소·구조화 데이터 태그 */
export function headTags({ meta, origin, pathname, withBusiness }: HeadInput): string {
  const url = `${origin}${pathname}`;
  const attr = (value: string) => `"${escapeHtml(value)}"`;
  const tags = [
    `<meta name="description" content=${attr(meta.description)} />`,
    meta.indexable
      ? `<link rel="canonical" href=${attr(url)} />`
      : '<meta name="robots" content="noindex" />',
    `<meta property="og:type" content="website" />`,
    `<meta property="og:locale" content="ko_KR" />`,
    `<meta property="og:site_name" content=${attr(SITE_NAME)} />`,
    `<meta property="og:title" content=${attr(meta.title)} />`,
    `<meta property="og:description" content=${attr(meta.description)} />`,
    `<meta property="og:url" content=${attr(url)} />`,
    `<meta property="og:image" content=${attr(`${origin}${OG_IMAGE_PATH}`)} />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
  ];
  if (withBusiness) tags.push(businessJsonLd(origin, meta.description));
  return tags.join('\n    ');
}

/**
 * 업체 구조화 데이터 (schema.org LocalBusiness). 주소·전화는 아직 샘플 값이라 넣지 않는다.
 * 실제 값이 정해지면 address·telephone·geo를 더한다.
 */
function businessJsonLd(origin: string, description: string): string {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name: SITE_NAME,
    description,
    url: `${origin}/`,
    image: `${origin}${OG_IMAGE_PATH}`,
  };
  // </script>로 태그가 닫히지 않게 꺾쇠를 유니코드로 바꾼다
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  return `<script type="application/ld+json">${json}</script>`;
}
