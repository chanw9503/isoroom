import { useRef, useState } from 'react';

/** 예약·문의 전 필수 동의 항목 */
export type AgreementKey = 'age' | 'privacy' | 'refund';

/**
 * 예약·문의 전 필수 동의 상태. 보낼 때 `confirm()`이 모두 동의했는지 알려 주고,
 * 빠진 게 있으면 문구를 띄우고 첫 빈 칸으로 포커스를 옮긴다. 동의 값은 서버로 보내지 않는다.
 */
export function useAgreements(keys: readonly AgreementKey[]) {
  const [checked, setChecked] = useState<ReadonlySet<AgreementKey>>(new Set());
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

  /** 보내기 직전에 부른다. 모두 동의했으면 true */
  function confirm() {
    if (isComplete) return true;
    setIsErrorShown(true);
    groupRef.current?.querySelector<HTMLInputElement>('input[data-item]:not(:checked)')?.focus();
    return false;
  }

  return { keys, checked, isComplete, isErrorShown, groupRef, toggle, toggleAll, confirm };
}

export type Agreements = ReturnType<typeof useAgreements>;
