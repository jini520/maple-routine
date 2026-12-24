/**
 * 지난 기록을 고쳐 쓰기 전에 받지 않은 기록을 받는 문과, 그동안 서는 창의 진행. 창은 `TaskHost` 가 세운다.
 *
 * @see docs/foundation/server-sync.md `받은 범위`
 */
import { create } from 'zustand'

import { missingRecords, type RecordNeed } from '../../lib/record-scope'
import { getServerSyncScope } from '../../storage/server-sync-scope'
import { useToastStore } from '../toast/store'
import { fillRecords } from './fill'

interface FillBeforeWriteState {
  /** 받은 줄 수와 전체 줄 수. 받지 않는 동안은 `null` */
  progress: { done: number; total: number } | null
}

export const useFillBeforeWriteStore = create<FillBeforeWriteState>()(() => ({ progress: null }))

/**
 * @param need 고쳐 쓸 주와 묶음. `'all'` 이면 남은 기록 전부
 * @returns 다 갖췄으면 참. 거짓이면 토스트를 띄웠고, 부르는 쪽은 쓰지 않는다
 * @example if (!(await fillBeforeWrite('all'))) return
 */
export async function fillBeforeWrite(need: RecordNeed | 'all'): Promise<boolean> {
  const scope = await getServerSyncScope()
  if (scope === null || (need !== 'all' && missingRecords(scope, need) === null)) return true
  useFillBeforeWriteStore.setState({ progress: { done: 0, total: 0 } })
  try {
    await fillRecords(need, (done, total) => useFillBeforeWriteStore.setState({ progress: { done, total } }))
    return true
  } catch {
    useToastStore.getState().showError('작업을 마치지 못했습니다')
    return false
  } finally {
    useFillBeforeWriteStore.setState({ progress: null })
  }
}
