import { AlertDialog } from '@base-ui/react/alert-dialog';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { LoaderCircle } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { markSignedOut } from '@client/api/queries/me-queries';
import { InlineAlert } from '@client/shared/components/inline-alert';
import { useIsDesktop } from '@client/shared/hooks/use-is-desktop';
import { BACKDROP_CLASS, sheetClass } from '@client/shared/lib/sheet-class';
import { Button, buttonVariants } from '@client/shared/ui/button';
import { toMessage } from '@client/api/error-messages';

import { deleteAccount } from '../api/auth-mutations';
import { saveProgress } from '../utils/login-progress';

export type WithdrawButtonProps = {
  /** 탈퇴한 뒤 (이 탭에 남은 입력을 지운다) */
  onWithdrawn: () => void;
};

/** 회원 탈퇴 (내 예약 E). 확인 창에서 한 번 더 눌러야 지운다 */
export function WithdrawButton({ onWithdrawn }: WithdrawButtonProps) {
  const isDesktop = useIsDesktop();
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  const withdraw = useMutation({
    mutationFn: deleteAccount,
    // 실패는 확인 창 안에서 알린다 (토스트는 창 뒤에 가려진다)
    meta: { silent: true },
    onSuccess: () => {
      setIsOpen(false);
      saveProgress(null);
      onWithdrawn();
      markSignedOut(queryClient);
      toast.success('탈퇴했어요');
    },
  });

  return (
    <AlertDialog.Root
      open={isOpen}
      onOpenChange={(open) => {
        if (withdraw.isPending) return;
        setIsOpen(open);
        withdraw.reset();
      }}
    >
      <AlertDialog.Trigger
        render={<Button variant="link" className="min-h-11 self-start px-0 text-ink-muted" />}
      >
        회원 탈퇴
      </AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className={BACKDROP_CLASS} />
        <AlertDialog.Popup className={sheetClass(isDesktop)}>
          <AlertDialog.Title className="text-page-title font-bold">
            회원 탈퇴할까요?
          </AlertDialog.Title>
          <AlertDialog.Description className="text-sub text-ink-sub">
            계정과 로그인 정보가 지워져요. 이미 한 예약은 그대로이고, 받은 메일의 확인 링크로 볼 수
            있어요.
          </AlertDialog.Description>
          {withdraw.isError && (
            <InlineAlert>탈퇴하지 못했어요. {toMessage(withdraw.error)}</InlineAlert>
          )}
          <div className="mt-1 flex gap-2.5">
            <AlertDialog.Close
              disabled={withdraw.isPending}
              className={buttonVariants({ variant: 'outline', className: 'flex-1' })}
            >
              그대로 두기
            </AlertDialog.Close>
            <Button
              variant="destructive"
              className="flex-1"
              onClick={() => withdraw.mutate()}
              disabled={withdraw.isPending}
              aria-busy={withdraw.isPending}
            >
              {withdraw.isPending && <LoaderCircle aria-hidden className="animate-spin" />}
              탈퇴하기
            </Button>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
