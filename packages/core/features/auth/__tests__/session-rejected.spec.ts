// 서버가 거절한 세션을 로그인 만료 알림으로 넘기는 일.
import type { NexonAuthConfig } from '../../../types/auth'

jest.mock('../../../storage/api-key', () => ({ getAuthConfig: jest.fn() }))
jest.mock('../store', () => {
  const noticeApiKeyIssue = jest.fn()
  return { useAuthStore: { getState: () => ({ noticeApiKeyIssue }) } }
})
const getAuthConfigMock = jest.requireMock('../../../storage/api-key').getAuthConfig as jest.Mock
const noticeApiKeyIssueMock = jest.requireMock('../store').useAuthStore.getState().noticeApiKeyIssue as jest.Mock

const { noticeRejectedSession } = require('../session-rejected') as typeof import('../session-rejected')

function loggedInWith(session: string): NexonAuthConfig {
  return { login: { id: 'n1', session }, apiKeys: [], mainKeyId: null } as unknown as NexonAuthConfig
}

beforeEach(() => {
  getAuthConfigMock.mockReset()
  noticeApiKeyIssueMock.mockClear()
})

it('지금 저장된 로그인의 세션이면 로그인 만료를 알린다', async () => {
  getAuthConfigMock.mockResolvedValue(loggedInWith('s1'))

  await noticeRejectedSession('s1')

  expect(noticeApiKeyIssueMock).toHaveBeenCalledExactlyOnceWith('signInRequired')
})

// 확인을 누르면 저장된 로그인을 지운다. 옛 세션의 늦은 답으로 알리면 방금 한 로그인이 지워진다.
it('다시 로그인한 뒤에 온 옛 세션의 거절은 알리지 않는다', async () => {
  getAuthConfigMock.mockResolvedValue(loggedInWith('s2'))

  await noticeRejectedSession('s1')

  expect(noticeApiKeyIssueMock).not.toHaveBeenCalled()
})

it('로그아웃했거나 저장소를 읽지 못하면 알리지 않는다', async () => {
  getAuthConfigMock.mockResolvedValueOnce({ login: null, apiKeys: [], mainKeyId: null })
  await noticeRejectedSession('s1')
  getAuthConfigMock.mockResolvedValueOnce(null)
  await noticeRejectedSession('s1')
  getAuthConfigMock.mockRejectedValueOnce(new Error('read'))
  await noticeRejectedSession('s1')

  expect(noticeApiKeyIssueMock).not.toHaveBeenCalled()
})
