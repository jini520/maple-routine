/**
 * 계산기 화면이 부르는 결과 저장과 기록 삭제. 앱과 웹이 같은 문구로 알리고 같은 때에 묻는 창을 닫는다.
 */
import { isSaveRejected } from '../manual-save/run'
import { useToastStore } from '../toast/store'
import { useBossProfitCalculatorStore, type CalculatorSaveMode } from './store'

/** 저장한 뒤에 띄우는 알림의 글 */
export const CALCULATOR_SAVED_MESSAGE = '결과를 저장했어요'

/** `failed` 면 묻는 창을 연 채로 둔다. `rejected` 는 다시 눌러도 같은 답이라 `saved` 와 같이 닫는다 */
export type CalculatorSaveOutcome = 'saved' | 'failed' | 'rejected'

/**
 * 결과 저장. 서버가 받으면 저장했다고, 받지 않으면 저장하지 못했다고 알린다. 다른 기기 때문에 거절된 저장은 저장 실행기가 이미 알려서
 * 문구를 겹쳐 띄우지 않는다.
 *
 * @example const outcome = await saveCalculatorResult('overwrite', new Date())
 */
export async function saveCalculatorResult(how: CalculatorSaveMode, now: Date): Promise<CalculatorSaveOutcome> {
  try {
    await useBossProfitCalculatorStore.getState().save(how, now)
  } catch (error) {
    if (isSaveRejected(error)) return 'rejected'
    useToastStore.getState().showError('결과를 저장하지 못했습니다')
    return 'failed'
  }
  useToastStore.getState().showSuccess(CALCULATOR_SAVED_MESSAGE)
  return 'saved'
}

/** 기록 지우기. 서버가 받지 않으면 알리고, 던지지 않는다. 기록은 목록에 그대로 남는다 */
export async function removeCalculatorRecord(id: string): Promise<void> {
  try {
    await useBossProfitCalculatorStore.getState().deleteRecord(id)
  } catch (error) {
    if (!isSaveRejected(error)) useToastStore.getState().showError('기록을 지우지 못했습니다')
  }
}
