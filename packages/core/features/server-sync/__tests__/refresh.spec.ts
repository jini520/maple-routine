// 받은 추적 목록이 비었을 때 앱에 남지 않게 하는 흐름.
import { installFakePreferences } from '../../../storage/__tests__/fake-preferences'
import { setTrackedCharacterOcids } from '../../../storage/character-selection'
import { useAppEntryStore } from '../../app-entry/store'
import { refreshAfterServerSync } from '../refresh'

const resolveFromStorage = jest.fn(async () => undefined)

beforeEach(() => {
  installFakePreferences()
  resolveFromStorage.mockClear()
  useAppEntryStore.setState({ stage: 'ready', resolveFromStorage })
})

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

// 다른 기기에서 추적 캐릭터를 바꾸면 이 기기의 목록이 비어 올 수 있다. 관리하는 캐릭터가 하나도 없는 채로 앱을 쓰게 두지 않는다.
it('추적 목록이 비면 진입 단계를 다시 판정한다', async () => {
  await setTrackedCharacterOcids([])

  refreshAfterServerSync(new Set(['trackedCharacters']))
  await settle()

  expect(resolveFromStorage).toHaveBeenCalledTimes(1)
})

it('캐릭터가 남았거나 앱을 열기 전이면 판정하지 않는다', async () => {
  await setTrackedCharacterOcids(['ocid-1'])
  refreshAfterServerSync(new Set(['trackedCharacters']))
  await settle()

  await setTrackedCharacterOcids([])
  useAppEntryStore.setState({ stage: 'characterSetup' })
  refreshAfterServerSync(new Set(['trackedCharacters']))
  await settle()

  expect(resolveFromStorage).not.toHaveBeenCalled()
})
