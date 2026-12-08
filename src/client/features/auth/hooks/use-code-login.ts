import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';

import { ApiError } from '@client/api/api-client';
import { meQueries } from '@client/api/queries/me-queries';
import { useClock } from '@client/shared/hooks/use-clock';
import { useNow } from '@client/shared/hooks/use-now';

import { sendLoginCode, verifyLoginCode } from '../api/auth-mutations';
import { LOGIN_CODE_ATTEMPTS, LOGIN_CODE_TTL_MS, RESEND_AFTER_MS } from '../constants';
import { loadProgress, saveProgress, type LoginProgress } from '../utils/login-progress';

const SECOND_MS = 1000;

function asApiError(caught: unknown): ApiError {
  return caught instanceof ApiError
    ? caught
    : new ApiError({ code: 'INTERNAL', status: 0, requestId: null });
}

/**
 * 이메일 코드 로그인 (ADR 38): 이메일 단계 → 코드 단계. 코드가 맞으면 서버가 쿠키를 심고
 * 손님 정보(/api/me)를 다시 물어, 이 화면을 쓰는 자리가 폼으로 바뀐다.
 * 남은 시간·틀린 횟수는 화면이 센다 (서버는 남은 기회를 알려 주지 않음). 판정은 서버가 한다.
 */
export function useCodeLogin() {
  const clock = useClock();
  const queryClient = useQueryClient();
  const now = useNow(SECOND_MS);
  // 코드를 쓸 수 있는 시간이 지난 진행 상태는 버리고 이메일 단계부터 (몇 시간 뒤 다시 연 경우)
  const [progress, setProgress] = useState<LoginProgress | null>(() => {
    const loaded = loadProgress();
    if (loaded && clock.now() - loaded.sentAt < LOGIN_CODE_TTL_MS) return loaded;
    saveProgress(null);
    return null;
  });
  const [step, setStep] = useState<'email' | 'code'>(() => (progress ? 'code' : 'email'));
  const [sendError, setSendError] = useState<ApiError | null>(null);
  const [verifyError, setVerifyError] = useState<ApiError | null>(null);
  const isSendingRef = useRef(false);
  const isVerifyingRef = useRef(false);

  // 실패는 모두 이 화면이 알린다 (중앙 토스트를 거치지 않으려고 mutation 없이 부른다).
  // 확인 중 표시는 요청이 끝난 뒤에도 폼으로 바뀔 때까지 두어야 해서 직접 센다
  const [isSending, setIsSending] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);

  function update(next: LoginProgress) {
    setProgress(next);
    saveProgress(next);
  }

  // 코드를 보낸 직후에는 1초 타이머가 아직 돌지 않았을 수 있어 보낸 시각보다 이르지 않게 본다
  const elapsed = progress ? Math.max(now - progress.sentAt, 0) : 0;
  const remainingMs = Math.max(LOGIN_CODE_TTL_MS - elapsed, 0);
  const resendInMs = Math.max(RESEND_AFTER_MS - elapsed, 0);
  const attemptsLeft = LOGIN_CODE_ATTEMPTS - (progress?.misses ?? 0);
  const isExpired = progress !== null && (remainingMs === 0 || attemptsLeft <= 0);

  /** 코드를 받는다 (처음, 다시 받기, 새 코드 받기 모두). 봇 검사 토큰은 부르는 화면의 칸에서 받는다 */
  async function send(email: string, getToken: () => Promise<string>) {
    if (isSendingRef.current) return;
    isSendingRef.current = true;
    setIsSending(true);
    setSendError(null);
    try {
      const token = await getToken().catch(() => {
        throw new ApiError({ code: 'BOT_CHECK_FAILED', status: 0, requestId: null });
      });
      await sendLoginCode(email, token);
      update({ email, sentAt: clock.now(), misses: 0 });
      setVerifyError(null);
      setStep('code');
    } catch (caught) {
      setSendError(asApiError(caught));
    } finally {
      isSendingRef.current = false;
      setIsSending(false);
    }
  }

  /** 코드를 확인한다. 틀리면 false (화면이 입력을 비운다) */
  async function verify(otp: string): Promise<boolean> {
    if (!progress || isVerifyingRef.current) return false;
    isVerifyingRef.current = true;
    setIsVerifying(true);
    setVerifyError(null);
    try {
      await verifyLoginCode(progress.email, otp);
      saveProgress(null);
      // 확인 중 표시는 폼으로 바뀔 때까지 둔다
      await queryClient.invalidateQueries({ queryKey: meQueries.all() });
      // 쿠키를 막는 브라우저면 로그인이 이어지지 않는다: 확인 중에 멈춰 있지 않게 알린다
      if (!queryClient.getQueryData(meQueries.detail().queryKey)) {
        throw new ApiError({ code: 'UNAUTHENTICATED', status: 401, requestId: null });
      }
      return true;
    } catch (caught) {
      const failure = asApiError(caught);
      if (failure.code === 'LOGIN_CODE_INVALID') {
        update({ ...progress, misses: progress.misses + 1 });
      } else if (failure.code === 'LOGIN_CODE_EXPIRED') {
        // 서버가 버린 코드: 기회를 다 쓴 것과 같게 다시 받기 화면으로
        update({ ...progress, misses: LOGIN_CODE_ATTEMPTS });
      }
      setVerifyError(failure);
      isVerifyingRef.current = false;
      setIsVerifying(false);
      return false;
    }
  }

  /** 이메일 단계로. 받은 코드는 화면 메모리에만 남겨 "받은 코드 적기"로 돌아올 수 있게 한다 */
  function changeEmail() {
    saveProgress(null);
    setSendError(null);
    setStep('email');
  }

  /** 같은 이메일로 받은 코드가 아직 쓸 수 있으면 코드 단계로 돌아간다 (너무 자주 받을 때) */
  function canReturnToCode(email: string) {
    return progress?.email === email && !isExpired;
  }

  function returnToCode() {
    if (!progress) return;
    saveProgress(progress);
    setSendError(null);
    setStep('code');
  }

  return {
    step,
    progress,
    remainingMs,
    resendInMs,
    attemptsLeft,
    isExpired,
    isSending,
    isVerifying,
    sendError,
    verifyError,
    send,
    verify,
    changeEmail,
    canReturnToCode,
    returnToCode,
  };
}

export type CodeLogin = ReturnType<typeof useCodeLogin>;
