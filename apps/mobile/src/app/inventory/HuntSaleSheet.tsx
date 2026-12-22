/**
 * 사냥 조각 · 코어 칸의 `판매`. 가계부의 `사냥 전리품 판매` 시트를 그 아이템의 칸이 골라진 채 연다. 둘 다 가계부 사냥 기록에서
 * 생겨 그 시트로 팔아 왔으므로 같은 일을 두 모양으로 하지 않는다.
 */
import { useEffect, useState } from 'react'

import { loadSheetAccounts, type SheetAccount } from '@maple-routine/core/features/cashbook/account-names'
import { loadMesoRate } from '@maple-routine/core/features/cashbook/meso-rate'
import { dataStartFloorDateKey } from '@maple-routine/core/features/cashbook/range'
import { useDataStartDateStore } from '@maple-routine/core/features/data-start-date/store'
import {
  loadFragmentStorage,
  loadHuntCoreFloors,
  loadHuntCoreStorage,
  loadHuntFragmentFloor,
  loadLastHunts,
  loadTrackedCharacters,
  recordIncome,
  recordIncomes,
} from '@maple-routine/core/features/cashbook/records'
import { useToastStore } from '@maple-routine/core/features/toast/store'
import { findHuntLoot } from '@maple-routine/core/lib/cashbook/hunt-loot'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'
import type { LastHunts } from '@maple-routine/core/storage/last-hunts'
import { IncomeSheet, type IncomeDraft } from '../cashbook/IncomeSheet'
import type { SheetCharacter } from '../cashbook/income/form-shared'

/**
 * @param props.itemKey 판매를 누른 칸의 아이템
 * @param props.ocids 그 칸의 메이플 ID · 월드 캐릭터. 목록과 `모든 캐릭터` 가 이 캐릭터만 세야 그 칸의 조각만 판다
 */
export function HuntSaleSheet(props: { itemKey: string; ocids: readonly string[]; onClose: () => void }): React.JSX.Element {
  const [todayDateKey] = useState(() => getCurrentKstDateKey(new Date()))
  const [characters, setCharacters] = useState<readonly SheetCharacter[]>([])
  const [accounts, setAccounts] = useState<readonly SheetAccount[]>([])
  const [lastHunts, setLastHunts] = useState<LastHunts>({})
  const dataStartDate = useDataStartDateStore((state) => state.startDateKey)

  useEffect(() => {
    void loadTrackedCharacters().then((all) => setCharacters(all.filter((each) => props.ocids.includes(each.ocid))))
  }, [props.ocids])

  useEffect(() => {
    void loadSheetAccounts().then(setAccounts, () => undefined)
    void loadLastHunts().then(setLastHunts)
  }, [])

  async function save(write: () => Promise<void>): Promise<void> {
    try {
      await write()
    } catch (error) {
      useToastStore.getState().showError('수입을 적지 못했습니다')
      throw error
    }
  }

  return (
    <IncomeSheet
      startCategory="hunt_loot_sale"
      startLootKind={findHuntLoot(props.itemKey)?.type}
      characters={characters}
      accounts={accounts}
      lastPointRate={null}
      lastHunts={lastHunts}
      loadMesoRate={loadMesoRate}
      loadFragmentStorage={loadFragmentStorage}
      loadHuntCoreStorage={loadHuntCoreStorage}
      loadHuntFragmentFloor={loadHuntFragmentFloor}
      loadHuntCoreFloors={loadHuntCoreFloors}
      dateKey={todayDateKey}
      todayDateKey={todayDateKey}
      earliestDateKey={dataStartFloorDateKey(todayDateKey, dataStartDate)}
      onSave={(draft: IncomeDraft) => save(() => recordIncome(draft, new Date()))}
      onSaveMany={(drafts) => save(() => recordIncomes(drafts, new Date()))}
      onClose={props.onClose}
    />
  )
}
