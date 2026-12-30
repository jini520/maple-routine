/**
 * 기록 시작일을 고르는 날짜 줄의 상태. 고를 수 있는 날은 가장 이른 손입력을 읽어야 정해져서 읽은 뒤에 달력을 연다.
 *
 * @see docs/features/settings.md `기록 시작일`
 */
import { useCallback, useEffect, useState } from 'react'

import { getCurrentKstDateKey } from '../../lib/scheduler/reset-clock'
import { getEarliestHandEntries, type EarliestHandEntries } from '../../storage/data-start-date'
import { getServerSyncScope } from '../../storage/server-sync-scope'
import { dataStartChoiceRange, historyFloorDateKey, type DataStartChoiceRange } from '../cashbook/range'
import { fetchRecordSummary } from '../server-sync/record-summary'
import { useToastStore } from '../toast/store'

const NO_ENTRIES: EarliestHandEntries = { cashbookDateKey: null, bossDateKey: null }

const earlier = (a: string | null, b: string | null): string | null => (a === null || (b !== null && b < a) ? b : a)

/**
 * 고를 수 있는 날. 기기에서 손입력을 못 읽으면 손입력이 없는 것으로 본다. 일부만 받은 기기는 서버에도 묻고, 받지 못하면 `null` 이다. 받지
 * 않은 손입력을 없는 것으로 보면 그 기록이 숨는 날을 고를 수 있다.
 */
async function loadDataStartChoiceRange(now: Date): Promise<DataStartChoiceRange | null> {
  let earliest = await getEarliestHandEntries().catch(() => NO_ENTRIES)
  if ((await getServerSyncScope()) !== null) {
    const summary = await fetchRecordSummary()
    if (summary === null) return null
    const { cashbookDate, bossDate } = summary.earliestHandEntries
    // 아직 올리지 못한 기록은 기기에만 있다.
    earliest = {
      cashbookDateKey: earlier(earliest.cashbookDateKey, cashbookDate),
      bossDateKey: earlier(earliest.bossDateKey, bossDate),
    }
  }
  return dataStartChoiceRange(getCurrentKstDateKey(now), earliest)
}

export interface DataStartChoice {
  /** 고를 수 있는 날. 읽기 전에는 `null` 이고 그동안 달력을 열지 않는다 */
  range: DataStartChoiceRange | null
  /** 고를 수 있는 날을 받지 못했다. 고른 날이 처음 값 그대로라 저장해도 된다 */
  failed: boolean
  /** 고른 날 */
  selected: string
  setSelected(dateKey: string): void
  /** 고를 수 있는 날을 다시 묻는다. 달력을 열어도 되면 참이고, 받지 못하면 토스트를 띄운다 */
  askRange(): Promise<boolean>
}

/**
 * 고른 날과 고를 수 있는 날을 드는 훅.
 *
 * @param initialDateKey 처음 고른 날. 없으면 기본값인 18개월 하한이다
 * @example const choice = useDataStartChoice(startDateKey)
 */
export function useDataStartChoice(initialDateKey: string | null): DataStartChoice {
  const [range, setRange] = useState<DataStartChoiceRange | null>(null)
  const [failed, setFailed] = useState(false)
  const [selected, setSelected] = useState(() => initialDateKey ?? historyFloorDateKey(getCurrentKstDateKey(new Date())))

  const settle = useCallback((next: DataStartChoiceRange | null) => {
    setRange(next)
    setFailed(next === null)
  }, [])

  useEffect(() => {
    let alive = true
    void loadDataStartChoiceRange(new Date()).then((next) => {
      if (alive) settle(next)
    })
    return () => {
      alive = false
    }
  }, [settle])

  const askRange = useCallback(async () => {
    const next = await loadDataStartChoiceRange(new Date())
    settle(next)
    if (next === null) useToastStore.getState().showError('기록을 불러오지 못했습니다')
    return next !== null
  }, [settle])

  return { range, failed, selected, setSelected, askRange }
}
