import type { ReactNode } from 'react';

import type { Me } from '@shared/schemas/me';
import type { RoomSummary } from '@shared/schemas/room';
import type { KstDate } from '@shared/time/kst';

import { useInquiryRequest } from '../hooks/use-inquiry-request';
import type { HourRange } from '../types';
import { InquiryForm } from './inquiry-form';
import { InquirySent } from './inquiry-sent';

export type InquiryPanelProps = {
  room: RoomSummary;
  date: KstDate;
  range: HourRange;
  headingLevel: 'h1' | 'h2';
  me: Me;
  account: ReactNode;
};

/** 아트홀 문의: 보내기 전에는 폼, 보낸 뒤에는 접수 화면 */
export function InquiryPanel({ room, date, range, headingLevel, me, account }: InquiryPanelProps) {
  const request = useInquiryRequest({ room, date, range });
  if (request.sent) {
    return (
      <InquirySent
        room={room}
        date={date}
        range={range}
        sent={request.sent}
        headingLevel={headingLevel}
      />
    );
  }
  return (
    <InquiryForm
      room={room}
      date={date}
      range={range}
      request={request}
      headingLevel={headingLevel}
      me={me}
      account={account}
    />
  );
}
