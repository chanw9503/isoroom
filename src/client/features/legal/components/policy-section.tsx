import type { ReactNode } from 'react';

export type PolicySectionProps = { title: string; id?: string; children: ReactNode };

/** 정책 페이지의 한 항목: 소제목(h2) + 본문 */
export function PolicySection({ title, id, children }: PolicySectionProps) {
  return (
    <section id={id} className="flex scroll-mt-4 flex-col gap-2">
      <h2 className="text-section font-bold">{title}</h2>
      <div className="flex flex-col gap-2 text-body text-ink-sub">{children}</div>
    </section>
  );
}
