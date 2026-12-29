/**
 * 기록 판 알림을 반복 단위로 모으는 자리. 기록을 여러 건 쓰는 반복이 끝날 때 구독자를 한 번 부른다.
 *
 * 쓰기마다 알리면 수익·지출 탭의 첫 수집에서 판을 구독하는 화면이 수백 번 다시 그려진다.
 *
 * @see docs/foundation/error-resilience.md 의 `기록 판 알림`
 */

let openBatches = 0
/** 함께 도는 반복의 수. 모두 끝나면 0 */
let batchesTogether = 0
const pending = new Set<() => void>()

/** 판 알림. 반복 밖이면 곧바로, 반복 안이면 마지막 반복이 끝날 때 한 번 부른다. */
export function notifyAfterBatch(notify: () => void): void {
  if (openBatches === 0) {
    notify()
    return
  }
  pending.add(notify)
}

/**
 * 기록을 여러 건 쓰는 반복. 안에서 오른 판은 겹친 반복까지 다 끝날 때 한 번 알린다.
 * 던져도 알린다. 던지기 전에 쓴 기록이 있을 수 있다.
 *
 * @param flush 모은 알림을 내는 일과 다른 반복이 함께 돌았는지를 받아 부르는 함수. 손으로 적는 저장이 동기화를 깨우지 않고 알릴 때
 *   줌. 함께 돈 반복 가운데 마지막에 끝난 것의 `flush` 만 쓰임. 다른 반복이 함께 돌았으면 그 반복의 알림도 섞여 있음
 * @example
 * return batchRecordWrites(() => recordEachRow(params))
 */
export async function batchRecordWrites<T>(
  write: () => Promise<T>,
  flush: (notifyAll: () => void, overlapped: boolean) => void = (notifyAll) => notifyAll(),
): Promise<T> {
  openBatches += 1
  batchesTogether += 1
  try {
    return await write()
  } finally {
    openBatches -= 1
    if (openBatches === 0) {
      const overlapped = batchesTogether > 1
      batchesTogether = 0
      const notifies = [...pending]
      pending.clear()
      flush(() => {
        for (const notify of notifies) notify()
      }, overlapped)
    }
  }
}
