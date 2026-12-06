/** 휴대폰 번호: 010은 뒤 8자리, 옛 번호(011, 016~019)는 뒤 7~8자리 */
const MOBILE = /^(010\d{8}|01[16789]\d{7,8})$/;
/** 번호에 쓸 수 있는 글자: 숫자, 빈칸, 하이픈, 괄호, 점, 맨 앞 + */
const ALLOWED = /^\+?[\d\s\-().]+$/;

/**
 * 연락처를 한 형식(`01012345678`)으로 맞춘다. 휴대폰 번호가 아니면 null.
 * `010-1234-5678`, `+82 10-1234-5678`, `82 10 1234 5678`은 모두 같은 번호다.
 */
export function normalizePhone(input: string): string | null {
  const trimmed = input.trim();
  if (!ALLOWED.test(trimmed)) return null;
  let digits = trimmed.replace(/\D/g, '');
  if (digits.startsWith('82')) digits = `0${digits.slice(2)}`;
  return MOBILE.test(digits) ? digits : null;
}
