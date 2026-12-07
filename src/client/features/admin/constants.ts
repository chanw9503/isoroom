import { Banknote, CalendarDays, CirclePlus, Mail, type LucideIcon } from 'lucide-react';

export type AdminNavItem = {
  to: '/admin' | '/admin/pending' | '/admin/quick' | '/admin/inquiries';
  label: string;
  /** PC 왼쪽 메뉴에서 쓰는 조금 긴 이름 */
  longLabel: string;
  icon: LucideIcon;
};

/** 사장님 메뉴 네 개 (폰 아래 탭 / PC 왼쪽 메뉴) */
export const ADMIN_NAV: readonly AdminNavItem[] = [
  { to: '/admin', label: '예약', longLabel: '예약', icon: CalendarDays },
  { to: '/admin/pending', label: '입금 대기', longLabel: '입금 대기', icon: Banknote },
  { to: '/admin/quick', label: '빠른 입력', longLabel: '빠른 입력', icon: CirclePlus },
  { to: '/admin/inquiries', label: '아트홀', longLabel: '아트홀 문의', icon: Mail },
];

/** 메뉴 옆에 보이는 건수 */
export type AdminNavCounts = Partial<Record<AdminNavItem['to'], number>>;
