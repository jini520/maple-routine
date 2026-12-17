// today 공유 컨텐츠 위젯에서 고른 메이플 ID.
//
// today 에 있는 동안만 남는다. 저장하지 않으므로 앱을 다시 켜면 첫 메이플 ID 이고, today 를 떠나면 화면이 비운다.
import { installFakePreferences, type FakePreferences } from '../../../storage/__tests__/fake-preferences'
import { removeLegacySharedMapleId, useTodaySharedMapleIdStore } from '../shared-maple-id'

let prefs: FakePreferences

beforeEach(() => {
  prefs = installFakePreferences()
  useTodaySharedMapleIdStore.setState({ mapleId: null })
})

it('고른 메이플 ID 를 메모리에만 들고 저장소에는 쓰지 않는다', () => {
  useTodaySharedMapleIdStore.getState().select('maple-2')

  expect(useTodaySharedMapleIdStore.getState().mapleId).toBe('maple-2')
  expect(prefs.set).not.toHaveBeenCalled()
})

it('reset 이 고른 것을 비운다', () => {
  useTodaySharedMapleIdStore.getState().select('maple-2')

  useTodaySharedMapleIdStore.getState().reset()

  expect(useTodaySharedMapleIdStore.getState().mapleId).toBeNull()
})

// 옛 설치본이 남긴 값은 아무도 읽지 않는다. 앱을 켤 때 셸이 부른다.
it('removeLegacySharedMapleId 가 옛 todaySharedMapleId 를 지우고 메모리는 건드리지 않는다', async () => {
  await prefs.set('todaySharedMapleId', 'maple-old')
  useTodaySharedMapleIdStore.getState().select('maple-2')

  await removeLegacySharedMapleId()

  await expect(prefs.get('todaySharedMapleId')).resolves.toBeNull()
  expect(useTodaySharedMapleIdStore.getState().mapleId).toBe('maple-2')
})

it('removeLegacySharedMapleId 는 못 지워도 던지지 않는다. 다음에 켤 때 다시 지운다', async () => {
  prefs.remove.mockRejectedValueOnce(new Error('native'))

  await expect(removeLegacySharedMapleId()).resolves.toBeUndefined()
})
