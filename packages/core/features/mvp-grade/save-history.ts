/**
 * 설정에서 고친 한 ID 의 등급 이력을 적는 함수. 동기화가 다시 읽는 `settings-store.ts` 에 두면, 기록을 받는 동기화와 서로 가져온다.
 *
 * @see docs/features/mvp-grade.md 설정
 */
import { firstChangedDate, type MvpGradeEntry } from '../../lib/mvp/history'
import { replaceMvpGradeHistory } from '../../storage/mvp-grades'
import { useToastStore } from '../toast/store'
import { afterGradeChange } from './after-change'
import { receiveRecordsFrom } from './receive-records'
import { useMvpGradeSettingsStore } from './settings-store'

/**
 * 이력을 통째로 바꿔 적고, 자동 수수료를 다시 계산한다. 다시 계산할 기록을 못 받거나 못 적으면 토스트로 알린다.
 *
 * @example await saveMvpGradeHistory(accountId, history, new Date())
 */
export async function saveMvpGradeHistory(accountId: string, history: MvpGradeEntry[], now: Date): Promise<void> {
  const before = useMvpGradeSettingsStore.getState().accounts.find((account) => account.accountId === accountId)?.history ?? []
  if (!(await receiveRecordsFrom(firstChangedDate(before, history), now))) return
  try {
    await replaceMvpGradeHistory(accountId, history, now.toISOString())
  } catch {
    useToastStore.getState().showError('등급 기록을 저장하지 못했습니다')
    return
  }
  useMvpGradeSettingsStore.setState(({ accounts }) => ({
    accounts: accounts.map((account) => (account.accountId === accountId ? { ...account, history } : account)),
  }))
  await afterGradeChange()
}
