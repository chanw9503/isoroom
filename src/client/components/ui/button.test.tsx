import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Button, buttonVariants } from './button';

// 기준: docs/adr/0023-quiet-screens-one-3d-room.md, 디자인 시스템 Button 미리보기.
// jsdom은 CSS를 계산하지 않으므로, 디자인 토큰 이름(클래스)이 붙는지로 확인한다.
// 실제 높이(44px 이상)는 tests/e2e/buttons.spec.ts가 브라우저에서 잰다.

const TOUCH_HEIGHTS = ['h-cta', 'h-control', 'h-touch-min', 'size-touch-min'];
const SIZES = ['default', 'cta', 'sm', 'pill', 'icon'] as const;

function classesOf(element: HTMLElement): string[] {
  return element.className.split(/\s+/);
}

describe('버튼', () => {
  describe('크기', () => {
    it('기본 크기는 높이 48px(h-control)를 쓴다', () => {
      // 실행
      render(<Button>다른 날짜 보기</Button>);

      // 확인
      expect(classesOf(screen.getByRole('button', { name: '다른 날짜 보기' }))).toContain(
        'h-control',
      );
    });

    it('화면 아래 주 버튼(cta)은 높이 56px(h-cta)를 쓴다', () => {
      // 실행
      render(<Button size="cta">2시간 예약하기</Button>);

      // 확인
      expect(classesOf(screen.getByRole('button', { name: '2시간 예약하기' }))).toContain('h-cta');
    });

    it.each(SIZES)('%s 크기는 손가락 기준 44px 이상인 높이를 쓴다', (size) => {
      // 실행
      const classes = buttonVariants({ size }).split(/\s+/);

      // 확인
      expect(classes.some((name) => TOUCH_HEIGHTS.includes(name))).toBe(true);
    });
  });

  describe('못 누를 때', () => {
    it('흐림(opacity)으로만 알리지 않고 이유 글자가 보인다', () => {
      // 실행
      render(<Button disabled>시간을 먼저 골라 주세요</Button>);

      // 확인
      const button = screen.getByRole('button', { name: '시간을 먼저 골라 주세요' });
      expect(button).toBeDisabled();
      expect(button).toBeVisible();
      expect(classesOf(button).filter((name) => name.includes('opacity'))).toEqual([]);
    });
  });

  describe('종류', () => {
    it('위험 종류는 danger 색 글자와 테두리를 쓴다', () => {
      // 실행
      render(<Button variant="destructive">예약 취소</Button>);

      // 확인
      const classes = classesOf(screen.getByRole('button', { name: '예약 취소' }));
      expect(classes).toContain('text-danger');
      expect(classes).toContain('border-danger');
    });
  });

  describe('테두리', () => {
    it('테두리 종류는 cn 없이 class로 넘겨도 테두리 색이 살아 있다', () => {
      // 실행: 기본 class가 border-transparent를 들고 있으면 variant의 색이 묻힌다
      const classes = buttonVariants({ variant: 'outline' }).split(/\s+/);

      // 확인
      expect(classes).toContain('border-control-border');
      expect(classes).not.toContain('border-transparent');
    });

    it('면으로 구분하는 종류는 테두리를 비워 둔다', () => {
      // 실행 · 확인
      for (const variant of ['default', 'secondary', 'ghost', 'link'] as const) {
        expect(buttonVariants({ variant }).split(/\s+/)).toContain('border-transparent');
      }
    });
  });

  describe('반응', () => {
    it('누를 때는 크기만 살짝 줄이고, 움직임 줄이기 설정이면 멈춘다', () => {
      // 실행
      const classes = buttonVariants().split(/\s+/);

      // 확인
      expect(classes).toContain('active:scale-[0.98]');
      expect(classes).toContain('motion-reduce:transition-none');
      expect(classes).not.toContain('transition-all');
    });

    it('키보드 포커스는 피아노 블랙 2px 테두리를 2px 띄워 그린다', () => {
      // 실행
      const classes = buttonVariants().split(/\s+/);

      // 확인
      expect(classes).toEqual(
        expect.arrayContaining([
          'focus-visible:outline-2',
          'focus-visible:outline-ink',
          'focus-visible:outline-offset-2',
        ]),
      );
    });
  });
});
