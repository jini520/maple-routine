// 넥슨 ID 를 연동한 뒤 캐릭터 관리를 여는 조건.
jest.mock('../../app-entry/store', () => ({ useAppEntryStore: { getState: jest.fn() } }))
jest.mock('../../auth/store', () => ({
  useAuthStore: {
    getState: () => ({
      accounts: [
        {
          accountId: 'maple-new',
          characters: [{ ocid: 'n1', name: 'n1', world: '스카니아', worldKey: 'scania', jobClass: '아델', level: 285 }],
        },
      ],
    }),
  },
}))
jest.mock('../../../storage/character-selection', () => ({ getTrackedCharacterOcids: jest.fn(async () => ['a1']) }))

import { linkedMapleIdToOpen } from '../open-after-link'

const { useAppEntryStore } = jest.requireMock('../../app-entry/store') as { useAppEntryStore: { getState: jest.Mock } }

it('앱 화면에 남아 있으면 연동한 계정의 메이플 ID 를 연다', async () => {
  useAppEntryStore.getState.mockReturnValue({ stage: 'ready' })

  await expect(linkedMapleIdToOpen()).resolves.toBe('maple-new')
})

// 겹치는 캐릭터가 없으면 연동이 이미 캐릭터 설정으로 보냈다. 그 위에 캐릭터 관리를 또 열지 않는다.
it('캐릭터 설정으로 보내졌으면 열지 않는다', async () => {
  useAppEntryStore.getState.mockReturnValue({ stage: 'characterSetup' })

  await expect(linkedMapleIdToOpen()).resolves.toBeNull()
})
