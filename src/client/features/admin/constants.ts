import { Banknote, CalendarDays, CirclePlus, Mail, type LucideIcon } from 'lucide-react';

export type AdminNavItem = {
  to: '/admin' | '/admin/pending' | '/admin/inquiries';
  label: string;
  /** PC 왼쪽 메뉴에서 쓰는 조금 긴 이름 */
  longLabel: string;
  icon: LucideIcon;
};

/** 사장님 메뉴 (폰 아래 탭 / PC 왼쪽 메뉴). 세 번째 자리에는 빠른 입력 버튼(QUICK_ENTRY_NAV)이 들어간다 */
export const ADMIN_NAV: readonly AdminNavItem[] = [
  { to: '/admin', label: '예약', longLabel: '예약', icon: CalendarDays },
  { to: '/admin/pending', label: '입금 대기', longLabel: '입금 대기', icon: Banknote },
  { to: '/admin/inquiries', label: '아트홀', longLabel: '아트홀 문의', icon: Mail },
];

/** 메뉴 세 번째 자리의 "빠른 입력". 화면을 옮기지 않고 지금 화면 위에 창을 연다 */
export const QUICK_ENTRY_NAV = { label: '빠른 입력', icon: CirclePlus } as const;

/** 메뉴 옆에 보이는 건수 */
export type AdminNavCounts = Partial<Record<AdminNavItem['to'], number>>;
