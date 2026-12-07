import { useCallback, useEffect, useState, type RefObject } from 'react';

/**
 * 옆으로 미는 영역의 오른쪽에 더 있는지 (흐림 표시용).
 * 창 크기뿐 아니라 PC 상세가 열려 영역이 좁아질 때도 다시 잰다. 밀 때는 돌려준 `update`를 부른다
 */
export function useHasMoreRight(ref: RefObject<HTMLElement | null>): {
  hasMoreRight: boolean;
  update: () => void;
} {
  const [hasMoreRight, setHasMoreRight] = useState(false);

  // 바뀌지 않는 함수: 부르는 쪽의 효과가 한 번만 돌게
  const update = useCallback(() => {
    const scroller = ref.current;
    if (!scroller) return;
    setHasMoreRight(scroller.scrollLeft + scroller.clientWidth < scroller.scrollWidth - 2);
  }, [ref]);

  useEffect(() => {
    const scroller = ref.current;
    update();
    if (!scroller || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(update);
    observer.observe(scroller);
    return () => observer.disconnect();
  }, [ref, update]);

  return { hasMoreRight, update };
}
