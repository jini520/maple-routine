/**
 * 입력 카드의 버튼이 돌려준 약속을 기다리는 훅. 앱의 카드 자리(`InputCardHost`)와 웹의 가격 단계(`PriceEntryStep`)가 함께 쓴다.
 *
 * 서버 답을 기다리는 저장이면 버튼의 처리기가 약속을 돌려준다. 그동안 카드는 열려 있고 누른 버튼이 스피너를 그린다. 먼저 닫으면 실패했을
 * 때 친 값이 사라지고, 실패 문구가 무엇에 대한 것인지 알 수 없다. 약속을 돌려주지 않는 처리기는 기다리지 않는다.
 */
import { useRef, useState } from 'react'

import type { InputCardPress } from '../../types/input-card'
import { isSaveRejected } from '../manual-save/run'

/** 누름이 끝난 모양. `rejected` 는 다른 기기 때문에 거절된 저장이라 다시 눌러도 같은 답이다 */
export type InputCardPressOutcome = 'done' | 'rejected' | 'failed'

/**
 * @example
 * const { waiting, press } = useInputCardPress()
 * press('confirm', () => request.onConfirm(next), (outcome) => { if (outcome !== 'failed') close() })
 */
export function useInputCardPress(): {
  /** 약속을 기다리는 버튼. 없으면 `null` */
  waiting: InputCardPress | null
  /** @param settled 처리기가 끝난 뒤에 한 번 부른다. 약속이 아니면 곧바로 `'done'` 이다 */
  press: (kind: InputCardPress, handler: () => void | Promise<void>, settled: (outcome: InputCardPressOutcome) => void) => void
} {
  const [waiting, setWaiting] = useState<InputCardPress | null>(null)
  // 같은 렌더에서 두 번 눌리면 상태는 아직 `null` 이다.
  const busy = useRef(false)

  function press(kind: InputCardPress, handler: () => void | Promise<void>, settled: (outcome: InputCardPressOutcome) => void): void {
    if (busy.current) return
    const result = handler()
    if (!(result instanceof Promise)) {
      settled('done')
      return
    }
    busy.current = true
    setWaiting(kind)
    void result
      .then(
        (): InputCardPressOutcome => 'done',
        (error: unknown): InputCardPressOutcome => (isSaveRejected(error) ? 'rejected' : 'failed'),
      )
      .then((outcome) => {
        busy.current = false
        setWaiting(null)
        settled(outcome)
      })
  }

  return { waiting, press }
}
