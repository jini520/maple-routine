/**
 * 손으로 적는 저장에 꽂는 동기화의 함수 셋. 앱과 웹의 `boot.ts` 가 `setManualSaveSync` 에 넘긴다.
 *
 * 화면 스토어가 가져오는 파일이 이 파일을 가져오면 import 가 한 바퀴 돈다. `refresh.ts` 가 그 스토어들을 가져오기 때문이다.
 *
 * @example setManualSaveSync(serverSyncForManualSave)
 */
import type { ManualSaveSync } from '../manual-save/sync-slot'
import { kickServerSync, serverSyncActivity } from './kick'
import { refreshAfterServerSync } from './refresh'

export const serverSyncForManualSave: ManualSaveSync = {
  afterRecordsChanged: (tables) => refreshAfterServerSync(tables),
  syncActivity: () => serverSyncActivity(),
  kickSync: () => void kickServerSync(),
}
