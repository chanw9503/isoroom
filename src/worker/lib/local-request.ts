const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/** 요청 주소가 내 컴퓨터(localhost)인지. 로컬 개발 전용 기능을 미리보기·운영에서 막는 데 쓴다 */
export function isLocalRequest(url: string): boolean {
  return LOCAL_HOSTS.has(new URL(url).hostname);
}
