import { createCn } from 'cn/config';

/**
 * tokens.css의 글자 크기 이름 (`--text-<이름>`). 바뀌면 cn.test.ts가 알려준다.
 * 기본 cn은 `text-body`가 크기인지 색인지 몰라서 `text-danger`(색)와 겹친다고 보고 지운다.
 */
export const FONT_SIZE_NAMES = [
  'page-title',
  'section',
  'figure',
  'field',
  'button',
  'body',
  'sub',
  'small',
  'caption',
] as const;

/** Tailwind 클래스 합치기. shadcn 부품과 화면 코드는 모두 이것을 쓴다. */
export const cn = createCn({
  extend: { classGroups: { 'font-size': [{ text: [...FONT_SIZE_NAMES] }] } },
});
