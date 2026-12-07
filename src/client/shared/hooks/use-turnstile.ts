import { useCallback, useEffect, useRef } from 'react';

// 보이지 않는 봇 검사 (Cloudflare Turnstile). 패키지 없이 공식 스크립트를 부른다.
// 신청할 때마다 새 토큰을 받는다 (토큰은 한 번만 쓸 수 있다).

type WidgetId = string;

type RenderOptions = {
  sitekey: string;
  execution: 'execute';
  appearance: 'interaction-only';
  callback: (token: string) => void;
  'error-callback': () => void;
};

/** 우리가 쓰는 Turnstile 기능만 (테스트는 이 모양의 가짜를 window.turnstile에 넣는다) */
export type TurnstileApi = {
  render: (container: HTMLElement, options: RenderOptions) => WidgetId;
  execute: (widget: WidgetId) => void;
  reset: (widget: WidgetId) => void;
  remove: (widget: WidgetId) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
/** Cloudflare 공개 테스트 키 (항상 통과). 로컬·테스트에서만 쓴다 */
const TEST_SITE_KEY = '1x00000000000000000000AA';

function siteKey(): string {
  const configured = import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined;
  if (configured) return configured;
  return import.meta.env.DEV || import.meta.env.MODE === 'test' ? TEST_SITE_KEY : '';
}

let loading: Promise<TurnstileApi> | null = null;

function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error()));
    script.onerror = () => {
      loading = null;
      reject(new Error());
    };
    document.head.append(script);
  });
  return loading;
}

/** 봇 검사를 받지 못함 (스크립트가 막혔거나 사이트 키가 없음). 화면은 BOT_CHECK_FAILED처럼 다룬다 */
export class TurnstileUnavailableError extends Error {
  constructor() {
    super('TURNSTILE_UNAVAILABLE');
    this.name = 'TurnstileUnavailableError';
  }
}

/**
 * 봇 검사 토큰을 받는 함수. `containerRef`를 화면에 붙인 빈 칸에 걸어 둔다.
 * 문제가 없으면 아무것도 보이지 않고, 의심스러울 때만 그 칸에 확인 상자가 뜬다.
 */
export function useTurnstile() {
  const containerRef = useRef<HTMLDivElement>(null);
  const widget = useRef<{ api: TurnstileApi; id: WidgetId } | null>(null);
  const pending = useRef<{ resolve: (token: string) => void; reject: () => void } | null>(null);

  useEffect(() => {
    return () => {
      if (widget.current) widget.current.api.remove(widget.current.id);
      widget.current = null;
    };
  }, []);

  const getToken = useCallback(async (): Promise<string> => {
    const key = siteKey();
    const container = containerRef.current;
    if (!key || !container) throw new TurnstileUnavailableError();
    let api: TurnstileApi;
    try {
      api = await loadTurnstile();
    } catch {
      throw new TurnstileUnavailableError();
    }
    widget.current ??= {
      api,
      id: api.render(container, {
        sitekey: key,
        execution: 'execute',
        appearance: 'interaction-only',
        callback: (token) => pending.current?.resolve(token),
        'error-callback': () => pending.current?.reject(),
      }),
    };
    const { id } = widget.current;
    return new Promise<string>((resolve, reject) => {
      pending.current = {
        resolve: (token) => {
          pending.current = null;
          resolve(token);
        },
        reject: () => {
          pending.current = null;
          reject(new TurnstileUnavailableError());
        },
      };
      api.reset(id);
      api.execute(id);
    });
  }, []);

  return { containerRef, getToken };
}
