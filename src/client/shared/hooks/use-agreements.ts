import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';

/** 필수 동의 항목. privacy는 예약·문의(이름·연락처), terms·memberPrivacy는 로그인(회원)용 */
export type AgreementKey = 'age' | 'terms' | 'privacy' | 'memberPrivacy' | 'refund';

/**
 * 예약·문의·로그인 전 필수 동의 상태. 보낼 때 `guard(send)`가 모두 동의했는지 알려 주고,
 * 빠진 게 있으면 문구를 띄우고 첫 빈 칸으로 포커스를 옮긴다. 동의 값은 서버로 보내지 않는다.
 */
export function useAgreements(keys: readonly AgreementKey[]) {
  const [checked, setChecked] = useState<ReadonlySet<AgreementKey>>(() => new Set());
  const [isErrorShown, setIsErrorShown] = useState(false);
  const groupRef = useRef<HTMLFieldSetElement>(null);
  const isComplete = keys.every((key) => checked.has(key));

  function update(next: ReadonlySet<AgreementKey>) {
    setChecked(next);
    if (keys.every((key) => next.has(key))) setIsErrorShown(false);
  }

  function toggle(key: AgreementKey) {
    const next = new Set(checked);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    update(next);
  }

  function toggleAll() {
    update(isComplete ? new Set() : new Set(keys));
  }

  /** 입력칸 오류와 함께 보일 때: 문구만 켠다 (포커스는 첫 입력칸 오류가 받는다) */
  function showError() {
    if (!isComplete) setIsErrorShown(true);
  }

  /** 보내기 직전에 부른다. 모두 동의했으면 true. 아니면 문구를 그린 뒤 첫 빈 칸으로 포커스 */
  function confirm() {
    if (isComplete) return true;
    flushSync(() => setIsErrorShown(true));
    groupRef.current?.querySelector<HTMLInputElement>('input[data-item]:not(:checked)')?.focus();
    return false;
  }

  /** 입력칸 검사를 통과한 뒤 부를 보내기. 동의까지 마쳤을 때만 `send`를 부른다 */
  function guard<T>(send: (values: T) => Promise<void>) {
    return async (values: T) => {
      if (confirm()) await send(values);
    };
  }

  return {
    keys,
    checked,
    isComplete,
    isErrorShown,
    groupRef,
    toggle,
    toggleAll,
    showError,
    guard,
  };
}

export type Agreements = ReturnType<typeof useAgreements>;
