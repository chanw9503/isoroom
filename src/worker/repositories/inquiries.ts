import type { Db } from '../db/client';
import { inquiries, messages } from '../db/schema';

type NewInquiry = typeof inquiries.$inferInsert & { id: string; studioId: string; email: string };

/** 문의 1줄 + 대기 메일 2건 (손님 접수 안내, 사장님 새 문의). 시간칸은 잡지 않는다. */
export function createInquiryStatements(
  db: Db,
  { inquiry, ownerEmail, now }: { inquiry: NewInquiry; ownerEmail: string; now: number },
) {
  const mail = (recipientRole: 'guest' | 'owner', recipient: string, kind: string) => ({
    id: crypto.randomUUID(),
    studioId: inquiry.studioId,
    inquiryId: inquiry.id,
    channel: 'email' as const,
    recipientRole,
    recipient,
    kind,
    status: 'queued' as const,
    createdAt: now,
  });
  return [
    db.insert(inquiries).values(inquiry),
    db
      .insert(messages)
      .values([
        mail('guest', inquiry.email, 'inquiry_received'),
        mail('owner', ownerEmail, 'owner_new_inquiry'),
      ]),
  ] as const;
}
