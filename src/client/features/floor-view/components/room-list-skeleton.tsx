/** 불러오는 중: 사진 목록 자리를 옅은 면으로 (폰 2개, PC 3개) */
export function RoomListSkeleton() {
  return (
    <output
      aria-label="방 목록을 불러오는 중"
      className="flex flex-col gap-6 lg:grid lg:grid-cols-3"
    >
      {[0, 1, 2].map((key) => (
        <div
          key={key}
          className="flex flex-col gap-3 [&:nth-child(3)]:hidden lg:[&:nth-child(3)]:flex"
        >
          <div className="aspect-3/2 w-full animate-pulse rounded-sm bg-surface motion-reduce:animate-none lg:aspect-4/3" />
          <div className="h-5 w-32 animate-pulse rounded-sm bg-surface motion-reduce:animate-none" />
        </div>
      ))}
    </output>
  );
}
