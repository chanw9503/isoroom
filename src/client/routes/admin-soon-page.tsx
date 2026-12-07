/** 아직 열리지 않은 사장님 메뉴 (M4 다음 PR에서 채운다) */
export function AdminSoonPage({ title }: { title: string }) {
  return (
    <main className="flex flex-1 flex-col gap-2 px-5 pt-8 lg:px-8">
      <h1 className="text-page-title font-bold">{title}</h1>
      <p className="text-sub text-ink-sub">다음 업데이트에서 열려요.</p>
    </main>
  );
}
