/**
 * 기록 시작일을 고르는 날짜 줄의 상태. 고를 수 있는 날은 가장 이른 손입력을 읽어야 정해져서 읽은 뒤에 달력을 연다.
 *
 * @see docs/features/settings.md `기록 시작일`
 */
import { useEffect, useState } from 'react'

import { getCurrentKstDateKey } from '../../lib/scheduler/reset-clock'
import { getEarliestHandEntries } from '../../storage/data-start-date'
import { dataStartChoiceRange, historyFloorDateKey, type DataStartChoiceRange } from '../cashbook/range'

/** 고를 수 있는 날. 손입력을 못 읽으면 손입력이 없는 것으로 본다. */
export async function loadDataStartChoiceRange(now: Date): Promise<DataStartChoiceRange> {
  const earliest = await getEarliestHandEntries().catch(() => ({ cashbookDateKey: null, bossDateKey: null }))
  return dataStartChoiceRange(getCurrentKstDateKey(now), earliest)
}

export interface DataStartChoice {
  /** 고를 수 있는 날. 읽기 전에는 `null` 이고 그동안 달력을 열지 않는다 */
  range: DataStartChoiceRange | null
  /** 고른 날 */
  selected: string
  setSelected(dateKey: string): void
}

/**
 * 고른 날과 고를 수 있는 날을 드는 훅.
 *
 * @param initialDateKey 처음 고른 날. 없으면 기본값인 18개월 하한이다
 * @example const choice = useDataStartChoice(startDateKey)
 */
export function useDataStartChoice(initialDateKey: string | null): DataStartChoice {
  const [range, setRange] = useState<DataStartChoiceRange | null>(null)
  const [selected, setSelected] = useState(() => initialDateKey ?? historyFloorDateKey(getCurrentKstDateKey(new Date())))

  useEffect(() => {
    let alive = true
    void loadDataStartChoiceRange(new Date()).then((next) => {
      if (alive) setRange(next)
    })
    return () => {
      alive = false
    }
  }, [])

  return { range, selected, setSelected }
}
