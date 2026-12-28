/**
 * 손으로 적는 저장이 동기화에 맡기는 일을 꽂는 자리.
 *
 * 저장 실행기(`run.ts`)는 동기화를 가져오지 않는다. 동기화는 받은 뒤 화면을 다시 읽히려고 화면 스토어들을 가져오고, 스토어들은
 * 저장하려고 실행기를 가져온다. 실행기까지 동기화를 가져오면 import 가 한 바퀴 돈다. 그래서 실행기는 여기 꽂힌 함수를 부르고, 앱과
 * 웹의 `boot.ts` 가 동기화의 함수를 꽂는다.
 */
import type { ServerSyncTable } from '../../storage/server-sync-queue'

/** 저장 실행기가 부르는 동기화의 함수 셋 */
export interface ManualSaveSync {
  /** 서버 id 로 바꾼 표를 읽는 화면을 다시 읽히는 함수 */
  afterRecordsChanged(tables: ReadonlySet<ServerSyncTable>): void
  /** 동기화의 움직임. 저장이 서버의 답을 기다리는 사이에 동기화가 돌았는지 보는 데 씀 */
  syncActivity(): { busy: boolean; starts: number }
  /** 동기화를 깨우는 함수. 결과를 기다리지 않음 */
  kickSync(): void
}

let sync: ManualSaveSync | null = null

/** 부팅이 한 번 부르는 꽂기. 테스트는 `null` 로 걷음 */
export function setManualSaveSync(next: ManualSaveSync | null): void {
  sync = next
}

/**
 * 꽂힌 동기화. 꽂기 전에 부르면 던진다. 조용히 넘어가면 거절된 저장 뒤에 받기가 돌지 않고, 동기화와 겹친 저장이 대기 줄을 지운다.
 */
export function manualSaveSync(): ManualSaveSync {
  if (sync === null) throw new Error('손으로 적는 저장에 동기화가 꽂히지 않았다. 부팅의 installPorts 가 setManualSaveSync 를 부른다')
  return sync
}
