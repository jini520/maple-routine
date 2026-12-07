/**
 * 지금 글자 배수를 담는 한 칸 저장소. `store.ts` 가 쓰고 앱의 글자 atom 과 SVG 글자가 `useTextScale` 로 읽는다.
 *
 * 앱의 `components/` 는 `features/` 의 스토어를 가져오지 못해서 이 칸을 구독한다. 초기값 1 은 저장된 단계를
 * 읽기 전의 기본 단계다.
 */
let current = 1
const listeners = new Set<() => void>()

export function getTextScale(): number {
  return current
}

/** 배수가 바뀌면 부를 함수를 건다. 돌려준 함수로 뗀다. */
export function subscribeTextScale(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** 같은 값이면 알리지 않는다. 고른 단계를 다시 고를 때 앱 전체가 다시 그려지지 않게. */
export function setTextScale(scale: number): void {
  if (scale === current) return
  current = scale
  for (const listener of [...listeners]) listener()
}

/** 테스트 격리용. */
export function __resetTextScaleForTest(): void {
  current = 1
  listeners.clear()
}
