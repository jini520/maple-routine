/**
 * 인벤토리 격자의 쿼리. 보스 드롭 · 가계부 · 인벤토리 표의 판이 오르면 무효화된다. 칸이 그 기록에서 세어지기 때문이다.
 */
import { queryOptions, useQuery } from '@tanstack/react-query'

import type { RecordNeed } from '../../lib/record-scope'
import { getCurrentKstDateKey } from '../../lib/scheduler/reset-clock'
import { queryKeys } from '../query/keys'
import { loadInventory, type InventoryView } from './load'
import { useQuerySubscribed } from '../query/subscription'
import { useRecordFill, type RecordFill } from '../server-sync/use-record-fill'

export function inventoryOptions(now: Date) {
  const todayDateKey = getCurrentKstDateKey(now)
  return queryOptions<InventoryView>({
    queryKey: queryKeys.inventory(todayDateKey),
    queryFn: () => loadInventory(todayDateKey, new Date()),
    staleTime: Number.POSITIVE_INFINITY,
    meta: {
      tables: ['boss_drop_records', 'income_records', 'spend_records', 'inventory_items', 'auth_methods'],
      dependsOn: ['tracked-ocids'],
    },
  })
}

/** 넣은 아이템 · 사냥 조각과 가격을 적지 않은 드롭의 전 기간 */
const INVENTORY_RECORDS: RecordNeed = { weeks: [], whole: ['cashbook', 'drops'] }

export interface Inventory {
  /** 아직 못 읽었으면 `undefined` 다. 화면은 그동안 빈 칸만 그린다 */
  data: InventoryView | undefined
  /** 서버의 기록을 받았는지. 받기 전에는 칸과 `아이템 추가` 를 보이지 않는다 */
  records: RecordFill
}

/** 새로 로그인한 기기는 서버에서 기록을 받은 뒤에 읽는다. */
export function useInventory(now: Date): Inventory {
  const records = useRecordFill(INVENTORY_RECORDS)
  const ready = records.state === 'ready'
  const { data } = useQuery({ ...inventoryOptions(now), subscribed: useQuerySubscribed(), enabled: ready })
  return { data: ready ? data : undefined, records }
}
