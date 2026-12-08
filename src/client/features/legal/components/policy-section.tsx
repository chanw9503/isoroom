import type { ReactNode } from 'react';

export type PolicySectionProps = { title: string; children: ReactNode };

/** 정책 페이지의 한 항목: 소제목(h2) + 본문 */
export function PolicySection({ title, children }: PolicySectionProps) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-section font-bold">{title}</h2>
      <div className="flex flex-col gap-2 text-body text-ink-sub">{children}</div>
    </section>
  );
}
