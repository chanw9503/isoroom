import { Link } from '@tanstack/react-router';
import { ChevronRight } from 'lucide-react';

import type { BookingStatus } from '@shared/constants/booking-status';

import { cn } from '@client/shared/lib/cn';
import { dateLabel, hourLabel } from '@client/shared/lib/kst-format';
import type { RecentBooking } from '@client/shared/lib/recent-bookings';

import { BOOKING_STATUS } from '../constants';
import { isEndedStatus } from '../utils/split-bookings';
import { RoomScene } from './room-scene';

export type RecentBookingListProps = {
  /** 계정 예약은 상태를 알고, 이 기기에 남긴 예약은 모른다 */
  bookings: (RecentBooking & { status?: BookingStatus })[];
  /** 목록 이름 (화면 읽기) */
  label: '이 기기의 예약' | '다가오는 예약' | '지난·취소된 예약';
};

/** 예약 목록 (시안 3-3, 내 예약 E). 누르면 그 예약의 입금 안내·상태 화면으로 간다 */
export function RecentBookingList({ bookings, label }: RecentBookingListProps) {
  return (
    <ul aria-label={label} className="m-0 flex list-none flex-col gap-2.5 p-0">
      {bookings.map((booking) => (
        <li key={booking.code}>
          <Link
            to="/b/$code"
            params={{ code: booking.code }}
            hash={`t=${booking.token}`}
            className={cn(
              'flex items-center gap-3.5 rounded-xl border border-rule p-3 transition-colors hover:bg-surface',
              isEndedStatus(booking.status) && 'bg-surface',
            )}
          >
            <span className="relative h-18 w-24 shrink-0 overflow-hidden rounded-md">
              {/* 방 그림을 카드 크기로 그린 뒤 줄여서 넣는다 */}
              <span className="absolute top-0 left-0 h-45 w-60 origin-top-left scale-40">
                <RoomScene />
              </span>
            </span>
            <span className="flex flex-1 flex-col items-start gap-1">
              {booking.status && (
                <span
                  className={cn(
                    'rounded-full px-2 py-0.5 text-caption font-bold text-on-ink',
                    BOOKING_STATUS[booking.status].chip,
                  )}
                >
                  {BOOKING_STATUS[booking.status].label}
                </span>
              )}
              <span
                className={cn(
                  'text-body font-bold',
                  isEndedStatus(booking.status) && 'text-ink-sub line-through',
                )}
              >
                {booking.roomName}
              </span>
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
