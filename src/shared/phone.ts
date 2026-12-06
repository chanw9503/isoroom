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
  // 국가번호: +82 / 82 / 0082. 뒤에 0을 남겨 쓴 경우(+82 010…)도 같은 번호로 본다
  if (digits.startsWith('0082')) digits = digits.slice(4);
  else if (digits.startsWith('82')) digits = digits.slice(2);
  digits = `0${digits.replace(/^0/, '')}`;
  return MOBILE.test(digits) ? digits : null;
}
