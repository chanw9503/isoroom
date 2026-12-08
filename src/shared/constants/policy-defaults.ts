/**
 * 운영 정책 기본값의 유일한 원본 (PRD 운영 정책). 코드에 숫자를 직접 쓰지 않고 여기서 가져온다.
 * POC에서는 고정값이고, v1부터 사장님이 설정에서 바꿀 수 있게 한다.
 */
export const POLICY = {
  /** 첫 시간칸 (10시 칸) */
  openHour: 10,
  /** 영업이 끝나는 시각. 마지막 시간칸은 21시 칸 (21~22시) */
  closeHour: 22,
  /** 예약 가능 범위: 오늘 포함 14일 */
  bookingWindowDays: 14,
  /** 웹 신청 마감: 시작 60분 전까지 */
  webCutoffMinutes: 60,
  /** 입금 기한: 신청(아트홀은 승인) 후 120분 */
  paymentWindowMinutes: 120,
  /** 입금 기한: 시작 30분 전보다 늦을 수 없음 */
  paymentBeforeStartMinutes: 30,
  /** 최소 이용시간: 연습실 1시간, 아트홀 2시간 */
  minHours: { instant: 1, inquiry: 2 },
  /** 아트홀 정리 시간: 끝난 뒤 1시간 (ADR 0018) */
  hallCleanupHours: 1,
  /** 아트홀 승인 마감: 시작 1시간 전부터 승인 불가 (ADR 0027). 입금할 시간이 30분 이상 남는다 */
  hallApprovalCutoffMinutes: 60,
  /** 이메일 로그인 코드: 5분 동안만, 한 번만 쓸 수 있다 (ADR 38) */
  loginCodeMinutes: 5,
  /** 한 코드에 틀릴 수 있는 횟수. 넘으면 새 코드를 받아야 한다 (ADR 38) */
  loginCodeAttempts: 3,
  /** 같은 이메일로 1분에 코드 받기 횟수 (ADR 38) */
  loginCodeRequestsPerMinute: 3,
  /** 같은 곳(IP)에서 1분에 코드 받기 횟수. 통신사 공유 IP를 생각해 이메일보다 넉넉히 (ADR 38) */
  loginCodeRequestsPerIpPerMinute: 10,
  /** 로그인 유지: 7일, 쓰면 하루에 한 번 7일로 다시 늘린다 (ADR 38) */
  sessionDays: 7,
} as const;
