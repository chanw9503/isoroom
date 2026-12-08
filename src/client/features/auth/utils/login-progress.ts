import { z } from 'zod';

// 코드를 받은 뒤의 진행 상태. 메일 앱에 다녀오다 인앱 브라우저가 페이지를 다시 열어도
// 코드 단계로 돌아오도록 이 탭의 sessionStorage에 둔다 (탭을 닫으면 사라짐). 코드는 두지 않는다.

const KEY = 'isoroom.login-code';

const progressSchema = z.object({
  email: z.string(),
  /** 코드를 보낸 순간 (UTC 밀리초) */
  sentAt: z.number(),
  /** 이 코드로 틀린 횟수 */
  misses: z.number(),
});

export type LoginProgress = z.infer<typeof progressSchema>;

export function loadProgress(): LoginProgress | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = progressSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** null이면 지운다. 저장이 막힌 브라우저(사생활 보호 모드)에서는 이 화면 메모리에만 남는다 */
export function saveProgress(progress: LoginProgress | null): void {
  try {
    if (progress) sessionStorage.setItem(KEY, JSON.stringify(progress));
    else sessionStorage.removeItem(KEY);
  } catch {
    // 저장하지 못해도 로그인은 이어진다
  }
}
