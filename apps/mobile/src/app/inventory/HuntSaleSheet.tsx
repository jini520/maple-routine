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
import { SAVE_ROUTES } from '@maple-routine/core/features/manual-save/routes'
import { isSaveRejected } from '@maple-routine/core/features/manual-save/run'
import { useToastStore } from '@maple-routine/core/features/toast/store'
import type { HuntOwner } from '@maple-routine/core/features/inventory/hunt-owners'
import { findHuntLoot } from '@maple-routine/core/lib/cashbook/hunt-loot'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'
import type { LastHunts } from '@maple-routine/core/storage/last-hunts'
import { IncomeSheet, type IncomeDraft } from '../cashbook/IncomeSheet'
import type { SheetCharacter } from '../cashbook/income/form-shared'

/**
 * @param props.itemKey 판매를 누른 칸의 아이템
 * @param props.owner 그 칸의 주인. 목록은 그 메이플 ID · 월드의 캐릭터 관리 캐릭터이고, 칸에 든 뺀 캐릭터의 보유는 얼굴 캐릭터의 줄이
 *   함께 센다. 목록과 `모든 캐릭터` 가 칸의 개수와 같아야 그 칸의 조각만 판다
 */
export function HuntSaleSheet(props: { itemKey: string; owner: HuntOwner; onClose: () => void }): React.JSX.Element {
  const { ocids, faceOcid, untracked } = props.owner
  const [todayDateKey] = useState(() => getCurrentKstDateKey(new Date()))
  const [characters, setCharacters] = useState<readonly SheetCharacter[]>([])
  const [accounts, setAccounts] = useState<readonly SheetAccount[]>([])
  const [lastHunts, setLastHunts] = useState<LastHunts>({})
  const dataStartDate = useDataStartDateStore((state) => state.startDateKey)

  useEffect(() => {
    void loadTrackedCharacters().then((all) => setCharacters(all.filter((each) => ocids.includes(each.ocid))))
  }, [ocids])

  useEffect(() => {
    void loadSheetAccounts().then(setAccounts, () => undefined)
    void loadLastHunts().then(setLastHunts)
  }, [])

  async function save(write: () => Promise<void>): Promise<void> {
    try {
      await write()
    } catch (error) {
      // 다른 기기 때문에 거절된 저장은 저장 실행기가 이미 알렸다.
      if (!isSaveRejected(error)) useToastStore.getState().showError('수입을 적지 못했습니다')
      throw error
    }
  }

  return (
    <IncomeSheet
      startCategory="hunt_loot_sale"
      startLootKind={findHuntLoot(props.itemKey)?.type}
      standIn={{ ocid: faceOcid, untracked }}
      characters={characters}
      accounts={accounts}
      lastPointRate={null}
      lastHunts={lastHunts}
      // 사냥 전리품 판매로만 열려 메소 획득량을 치는 사냥 폼이 서지 않는다.
      typedMesoRates={{}}
      loadMesoRate={loadMesoRate}
      loadFragmentStorage={loadFragmentStorage}
      loadHuntCoreStorage={loadHuntCoreStorage}
      loadHuntFragmentFloor={loadHuntFragmentFloor}
      loadHuntCoreFloors={loadHuntCoreFloors}
      dateKey={todayDateKey}
      todayDateKey={todayDateKey}
      earliestDateKey={dataStartFloorDateKey(todayDateKey, dataStartDate)}
      onSave={(draft: IncomeDraft) => save(() => recordIncome(draft, new Date(), {}, SAVE_ROUTES.inventoryHuntSale))}
      onSaveMany={(drafts) => save(() => recordIncomes(drafts, new Date(), SAVE_ROUTES.inventoryHuntSale))}
      onClose={props.onClose}
    />
  )
}
