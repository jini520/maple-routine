/**
 * 받은 범위(`storage/server-sync-scope.ts`)를 화면이 렌더 중에 읽는 스토어. 화면은 이것으로 받지 않은 달인지 가른다.
 *
 * 저장소가 원본이다. 기록을 쓰거나 서버에 보내는 코드는 스토어가 아니라 저장소를 읽는다.
 */
import { create } from 'zustand'

import { missingRecords, type RecordGroup, type RecordScope } from '../../lib/record-scope'
import { getServerSyncScope, setServerSyncScope } from '../../storage/server-sync-scope'

export const useRecordScopeStore = create<{ scope: RecordScope | null }>()(() => ({ scope: null }))

/**
 * 그 묶음을 받았는지. 가계부 묶음을 받기 전에는 기록 시트를 열지 않는다. 시트가 보관한 조각 · 코어와 지난 기록을 읽는다.
 *
 * @example const canEnter = useRecordGroupReceived('cashbook')
 */
export function useRecordGroupReceived(group: RecordGroup): boolean {
  return useRecordScopeStore((state) => missingRecords(state.scope, { weeks: [], whole: [group] }) === null)
}

/** 저장된 범위를 스토어에 싣는다. 앱을 켤 때 첫 화면보다 먼저 부른다. 못 읽으면 전부 받은 기기로 본다. */
export async function restoreRecordScope(): Promise<void> {
  show(await getServerSyncScope().catch(() => null))
}

/** 범위를 적고 스토어를 맞춘다. */
export async function saveRecordScope(scope: RecordScope | null): Promise<void> {
  await setServerSyncScope(scope)
  show(scope)
}

/** 내용이 같으면 알리지 않는다. 알리면 가계부 · 통계가 받은 주가 늘어난 줄 알고 오늘의 강화 내역을 다시 받는다. */
function show(scope: RecordScope | null): void {
  if (JSON.stringify(scope) !== JSON.stringify(useRecordScopeStore.getState().scope)) useRecordScopeStore.setState({ scope })
}
