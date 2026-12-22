/** 넥슨 ID 를 연동한 뒤 캐릭터 관리에서 열 메이플 ID. */
import { getTrackedCharacterOcids } from '../../storage/character-selection'
import { useAppEntryStore } from '../app-entry/store'
import { useAuthStore } from '../auth/store'
import { mapleIdToOpenOf } from './deactivation'

/**
 * 연동에 성공한 직후에 부른다. 연동이 캐릭터 설정 화면으로 보냈거나 그 계정에 추적 캐릭터가 이미 있으면 `null` 이다.
 *
 * @example const mapleId = await linkedMapleIdToOpen()
 */
export async function linkedMapleIdToOpen(): Promise<string | null> {
  if (useAppEntryStore.getState().stage !== 'ready') return null
  return mapleIdToOpenOf(useAuthStore.getState().accounts, (await getTrackedCharacterOcids().catch(() => null)) ?? [])
}
