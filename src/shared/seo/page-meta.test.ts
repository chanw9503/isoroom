import { describe, expect, it } from 'vitest';

import { pageMetaFor, SITE_NAME } from './page-meta';

describe('주소별 검색 정보 (pageMetaFor)', () => {
  it('첫 주소(/)는 검색에 올리고 업체 이름과 소개를 제목에 넣는다', () => {
    const meta = pageMetaFor('/');

    expect(meta.indexable).toBe(true);
    expect(meta.title).toContain(SITE_NAME);
    expect(meta.title).toContain('연습실');
    expect(meta.description.length).toBeGreaterThan(20);
  });

  it('예약 목록(/rooms)은 검색에 올리고 랜딩과 다른 제목을 쓴다', () => {
    const meta = pageMetaFor('/rooms');

    expect(meta.indexable).toBe(true);
    expect(meta.title).not.toBe(pageMetaFor('/').title);
  });

  it('방 상세는 방 이름을 제목과 설명에 넣고 검색에 올린다', () => {
    const meta = pageMetaFor('/rooms/lien_piano-1', { roomName: '피아노 1' });

    expect(meta.indexable).toBe(true);
    expect(meta.title).toBe(`피아노 1 · ${SITE_NAME}`);
    expect(meta.description).toContain('피아노 1');
  });

  it('없는 방(방 이름을 못 찾음)은 검색에서 뺀다', () => {
    expect(pageMetaFor('/rooms/nope').indexable).toBe(false);
  });

  it('시간 고르기·예약자 정보·문의 단계는 검색에서 뺀다', () => {
    for (const step of ['time', 'info', 'inquiry']) {
      expect(pageMetaFor(`/rooms/a/${step}`, { roomName: '피아노 1' }).indexable).toBe(false);
    }
  });

  it('약관·환불·개인정보 안내는 검색에 올린다', () => {
    for (const path of ['/policy/refund', '/policy/terms', '/policy/privacy']) {
      const meta = pageMetaFor(path);
      expect(meta.indexable).toBe(true);
      expect(meta.title).toContain(SITE_NAME);
    }
  });

  it('예약 확인·내 예약·사장님 화면은 검색에서 뺀다', () => {
    for (const path of ['/b/AB12CD', '/my', '/admin', '/admin/pending']) {
      expect(pageMetaFor(path).indexable).toBe(false);
    }
  });

  it('모르는 주소는 검색에서 빼고 기본 제목을 쓴다', () => {
    const meta = pageMetaFor('/no-such-page');

    expect(meta.indexable).toBe(false);
    expect(meta.title).toContain(SITE_NAME);
  });

  it('끝에 / 가 붙은 주소도 같은 페이지로 본다', () => {
    expect(pageMetaFor('/rooms/')).toEqual(pageMetaFor('/rooms'));
  });
});
