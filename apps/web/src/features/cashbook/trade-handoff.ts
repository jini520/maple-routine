/**
 * 거래 내역의 `거래로 이동` 이 가계부에 넘기는 기록. 페이지를 옮겨도 남는 모듈 값이다. 주소에 싣지 않는 것은 기록 전체를 넘겨야 해서다.
 * 그래서 가계부 페이지를 새로 고치면 창은 다시 열리지 않는다.
 */
import type { CashbookTradeTarget } from '@maple-routine/core/features/trade-history/target'

let pending: CashbookTradeTarget | null = null

/** 가계부로 가기 전에 넘길 기록을 둔다 */
export function handOffTrade(target: CashbookTradeTarget): void {
  pending = target
}

/**
 * 가계부가 받을 기록. 지우지 않고 본다. 개발 모드의 React 는 상태 초기값을 두 번 불러서, 보면서 지우면 둘째 부름이 빈 값을 받는다.
 */
export function peekTradeHandoff(): CashbookTradeTarget | null {
  return pending
}

/** 받은 기록을 지운다. 남기면 가계부에 다시 들어올 때마다 같은 창이 열린다 */
export function clearTradeHandoff(): void {
  pending = null
}
