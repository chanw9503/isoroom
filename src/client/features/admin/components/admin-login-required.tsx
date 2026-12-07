import { LockKeyhole } from 'lucide-react';

/** 관리자 API가 401일 때: 손님 주소에서 열었거나 로그인이 풀린 경우 (ADR 31) */
export function AdminLoginRequired() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-[420px] flex-col justify-center gap-4 px-5">
      <LockKeyhole aria-hidden className="size-8 text-ink-sub" />
      <h1 className="text-page-title font-bold">로그인이 필요해요</h1>
      <p className="text-sub text-ink-sub">
        사장님 화면은 사장님 주소에서 열어 주세요. 주소를 열면 이메일로 받은 일회용 코드로 들어와요.
      </p>
      <p className="text-small text-ink-muted">
        이미 사장님 주소라면 새로 고침해서 다시 로그인해 주세요.
      </p>
    </main>
  );
}
