export type ScrollMoreFadeProps = {
  /** 오른쪽에 더 있을 때만 (`useHasMoreRight`) */
  isShown: boolean;
};

/** 옆으로 미는 판의 오른쪽 흐림: 더 있다는 표시. 부모는 relative, 판은 rounded-xl */
export function ScrollMoreFade({ isShown }: ScrollMoreFadeProps) {
  if (!isShown) return null;
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-y-px right-px w-8 rounded-r-xl bg-linear-to-l from-paper to-transparent"
    />
  );
}
