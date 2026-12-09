import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Mail } from 'lucide-react';

import { markSignedOut } from '@client/api/queries/me-queries';
import { Button } from '@client/shared/ui/button';

import { signOut } from '../api/auth-mutations';
import { LOGIN_COPY, type LoginPurpose } from '../constants';

export type SignedInAsProps = {
  email: string;
  purpose: LoginPurpose;
  onSignedOut: () => void;
};

/** 폼 위의 "○○ 으로 예약해요 · 로그아웃" (시안 C). 로그아웃하면 같은 자리가 로그인으로 바뀐다 */
export function SignedInAs({ email, purpose, onSignedOut }: SignedInAsProps) {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: signOut,
    onSuccess: () => {
      onSignedOut();
      markSignedOut(queryClient);
    },
  });

  return (
    <div className="flex items-center gap-2 rounded-xl border border-rule py-1 pr-1 pl-3.5">
      <Mail aria-hidden className="size-4 shrink-0 text-ink-muted" />
      <p className="min-w-0 flex-1 text-small break-all text-ink-sub">
        {LOGIN_COPY[purpose].signedIn(email)}
      </p>
      <Button
        type="button"
        variant="link"
        size="sm"
        className="min-h-11 shrink-0"
        disabled={mutation.isPending}
        onClick={() => mutation.mutate()}
      >
        로그아웃
      </Button>
    </div>
  );
}
