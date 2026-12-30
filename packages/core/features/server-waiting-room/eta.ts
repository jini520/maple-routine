/**
 * 대기실의 남은 시간 글자. 서버가 들이는 속도로 어림한 초라 `약` 을 붙인다.
 *
 * 올려 적는다. 짧게 적었다가 늘어나는 것보다 길게 적었다가 일찍 열리는 편이 덜 답답하다.
 *
 * @example formatWaitEta(14) // '약 20초'
 */
export function formatWaitEta(seconds: number): string {
  const tens = Math.max(10, Math.ceil(seconds / 10) * 10)
  if (tens < 60) return `약 ${tens}초`
  return `약 ${Math.max(1, Math.ceil(seconds / 60))}분`
}
