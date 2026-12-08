import { Banknote, CalendarDays, Images, Mail, type LucideIcon } from 'lucide-react';

export type AdminNavItem = {
  to: '/admin' | '/admin/pending' | '/admin/inquiries' | '/admin/photos';
  label: string;
  /** PC 왼쪽 메뉴에서 쓰는 조금 긴 이름 */
  longLabel: string;
  icon: LucideIcon;
  /** 아래 주소(/admin/photos/…)에서도 이 메뉴를 켠다. 예약(/admin)은 모든 주소의 앞이라 끈다 */
  matchesChildren?: boolean;
};

/** 사장님 메뉴 (폰 아래 탭 / PC 왼쪽 메뉴). 화면을 옮기는 것만 둔다. 예약 넣기는 각 화면의 버튼으로 연다 */
export const ADMIN_NAV: readonly AdminNavItem[] = [
  { to: '/admin', label: '예약', longLabel: '예약', icon: CalendarDays },
  { to: '/admin/pending', label: '입금 대기', longLabel: '입금 대기', icon: Banknote },
  { to: '/admin/inquiries', label: '아트홀', longLabel: '아트홀 문의', icon: Mail },
  { to: '/admin/photos', label: '사진', longLabel: '방 사진', icon: Images, matchesChildren: true },
];

/** 메뉴 옆에 보이는 건수 */
export type AdminNavCounts = Partial<Record<AdminNavItem['to'], number>>;
