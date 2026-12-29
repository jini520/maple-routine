/** MVP 등급을 묻는 흐름의 preferences 네 칸. 주간 확인 끄기 · 마지막으로 확인한 주 · 일괄 적용을 물었는가 · 온보딩 MVP 화면. */
import { periodCodeOf, periodKeyOfCode } from '../lib/boss/period-code'
import { STORAGE_KEYS } from './keys'
import { preferences } from './ports'
import { whenRecordsReleased } from './record-hold'
import { prefsOf, type SaveSession } from './save-session'
import { enqueueChangedSetting } from './server-sync-queue'

/** `앞으로 등급은 직접 바꿀게요` 를 켰나. */
export async function getMvpWeeklyCheckOff(): Promise<boolean> {
  await whenRecordsReleased()
  return (await preferences.get(STORAGE_KEYS.isMvpWeeklyCheckOff)) === 'true'
}

/**
 * @param session 손으로 적는 저장이 주는 쓰는 곳. 주면 서버가 받은 뒤에 Preferences 에 적힘
 */
export async function setMvpWeeklyCheckOff(off: boolean, session?: SaveSession): Promise<void> {
  await whenRecordsReleased()
  const prefs = prefsOf(session)
  const before = (await prefs.get(STORAGE_KEYS.isMvpWeeklyCheckOff)) === 'true'
  if (off) await prefs.set(STORAGE_KEYS.isMvpWeeklyCheckOff, 'true')
  else await prefs.remove(STORAGE_KEYS.isMvpWeeklyCheckOff)
  await enqueueChangedSetting('isMvpWeeklyCheckOff', before, off, session)
}

/** 마지막으로 등급을 확인한 주의 목요일. 저장은 주차 값이다. 없거나 꼴이 다르면 `null`. */
export async function getMvpLastCheckedWeek(): Promise<string | null> {
  await whenRecordsReleased()
  const code = await preferences.get(STORAGE_KEYS.mvpLastCheckedWeekCode)
  return code === null ? null : periodKeyOfCode(code)
}

/**
 * 목요일이 아닌 주는 주차 값으로 적을 수 없어 던진다.
 *
 * @param session 손으로 적는 저장이 주는 쓰는 곳. 주면 서버가 받은 뒤에 Preferences 에 적힘
 */
export async function setMvpLastCheckedWeek(week: string, session?: SaveSession): Promise<void> {
  await whenRecordsReleased()
  const code = periodCodeOf(week)
  if (code === null || !code.startsWith('W')) throw new Error(`주간 기간 key 가 아니다: ${week}`)
  const prefs = prefsOf(session)
  const before = await prefs.get(STORAGE_KEYS.mvpLastCheckedWeekCode)
  await prefs.set(STORAGE_KEYS.mvpLastCheckedWeekCode, code)
  await enqueueChangedSetting('mvpLastCheckedWeekCode', before, code, session)
}

/** 기존 사용자의 첫 흐름을 마쳤나. 마치면 일괄 적용 체크박스를 다시 안 세운다. */
export async function getMvpBulkApplyAsked(): Promise<boolean> {
  await whenRecordsReleased()
  return (await preferences.get(STORAGE_KEYS.isMvpBulkApplyAsked)) === 'true'
}

/**
 * @param session 손으로 적는 저장이 주는 쓰는 곳. 주면 서버가 받은 뒤에 Preferences 에 적힘
 */
export async function setMvpBulkApplyAsked(session?: SaveSession): Promise<void> {
  await whenRecordsReleased()
  const prefs = prefsOf(session)
  const before = (await prefs.get(STORAGE_KEYS.isMvpBulkApplyAsked)) === 'true'
  await prefs.set(STORAGE_KEYS.isMvpBulkApplyAsked, 'true')
  await enqueueChangedSetting('isMvpBulkApplyAsked', before, true, session)
}

/** 온보딩 MVP 등급 화면에 들어갔고 아직 시작하기를 안 눌렀나. */
export async function getMvpOnboardingPending(): Promise<boolean> {
  return (await preferences.get(STORAGE_KEYS.mvpOnboardingPending)) === 'true'
}

export async function setMvpOnboardingPending(pending: boolean): Promise<void> {
  if (pending) await preferences.set(STORAGE_KEYS.mvpOnboardingPending, 'true')
  else await preferences.remove(STORAGE_KEYS.mvpOnboardingPending)
}
