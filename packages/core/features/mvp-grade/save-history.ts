/**
 * 설정에서 고친 한 ID 의 등급 이력을 적는 함수. 동기화가 다시 읽는 `settings-store.ts` 에 두면, 기록을 받는 동기화와 서로 가져온다.
 *
 * @see docs/features/mvp-grade.md 설정
 */
import { firstChangedDate, type MvpGradeEntry } from '../../lib/mvp/history'
import { replaceMvpGradeHistory } from '../../storage/mvp-grades'
import { SAVE_ROUTES } from '../manual-save/routes'
import { isSaveRejected, runManualSave } from '../manual-save/run'
import { useToastStore } from '../toast/store'
import { afterGradeChange } from './after-change'
import { receiveRecordsFrom } from './receive-records'
import { useMvpGradeSettingsStore } from './settings-store'

/** 다시 계산할 기록을 받지 못해 이력을 적지 않았다는 오류. 받는 쪽이 토스트를 이미 띄웠다 */
export class RecordsNotReceivedError extends Error {
  constructor() {
    super('고친 등급이 적용되는 기록을 받지 못했다')
    this.name = 'RecordsNotReceivedError'
  }
}

/**
 * 이력을 통째로 바꿔 적고, 자동 수수료를 다시 계산한다. 다시 계산할 기록을 못 받거나 못 적으면 토스트로 알리고 던진다. 삼키면
 * 부른 시트가 실패를 모르고 닫힌다. 다른 기기 때문에 거절된 저장은 저장이 거절 문구를 띄워 여기서는 띄우지 않는다.
 *
 * @example await saveMvpGradeHistory(accountId, history, new Date())
 */
export async function saveMvpGradeHistory(accountId: string, history: MvpGradeEntry[], now: Date): Promise<void> {
  const before = useMvpGradeSettingsStore.getState().accounts.find((account) => account.accountId === accountId)?.history ?? []
  if (!(await receiveRecordsFrom(firstChangedDate(before, history), now))) throw new RecordsNotReceivedError()
  try {
    await runManualSave(SAVE_ROUTES.mvpGradeHistory, (session) => replaceMvpGradeHistory(accountId, history, now.toISOString(), session))
  } catch (error) {
    if (!isSaveRejected(error)) useToastStore.getState().showError('등급 기록을 저장하지 못했습니다')
    throw error
  }
  useMvpGradeSettingsStore.setState(({ accounts }) => ({
    accounts: accounts.map((account) => (account.accountId === accountId ? { ...account, history } : account)),
  }))
  await afterGradeChange()
}
