import { Link } from '@tanstack/react-router';
import { ChevronRight } from 'lucide-react';

import { dateLabel, hourLabel } from '@client/shared/lib/kst-format';
import type { RecentBooking } from '@client/shared/lib/recent-bookings';

import { RoomScene } from './room-scene';

export type RecentBookingListProps = { bookings: RecentBooking[] };

/** 이 기기에서 신청한 예약 (시안 3-3). 누르면 그 예약의 입금 안내·상태 화면으로 간다 */
export function RecentBookingList({ bookings }: RecentBookingListProps) {
  return (
    <ul aria-label="이 기기의 예약" className="m-0 flex list-none flex-col gap-2.5 p-0">
      {bookings.map((booking) => (
        <li key={booking.code}>
          <Link
            to="/b/$code"
            params={{ code: booking.code }}
            hash={`t=${booking.token}`}
            className="flex items-center gap-3.5 rounded-xl border border-rule p-3 transition-colors hover:bg-surface"
          >
            <span className="relative h-18 w-24 shrink-0 overflow-hidden rounded-md">
              {/* 방 그림을 카드 크기로 그린 뒤 줄여서 넣는다 */}
              <span className="absolute top-0 left-0 h-45 w-60 origin-top-left scale-40">
                <RoomScene />
              </span>
            </span>
            <span className="flex flex-1 flex-col gap-1">
              <span className="text-body font-bold">{booking.roomName}</span>
              <span className="text-sub text-ink-sub">
                {dateLabel(booking.date)} {hourLabel(booking.startHour)}~
                {hourLabel(booking.endHour)}
              </span>
            </span>
            <ChevronRight aria-hidden className="size-4.5 text-ink-muted" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
