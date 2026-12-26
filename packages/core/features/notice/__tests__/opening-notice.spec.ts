// 켤 때의 공지 알림. OS 의 API 는 답을 한 번만 준다. 진입점과 `useNoticeDelivery` 가 따로 읽으면 뒤에 읽는 쪽이 빈 답을 받아 공지가
// 열리지 않고, 답을 계속 들고 있으면 화면이 다시 설 때마다 그 공지가 또 열린다.
jest.mock('../../../native/push', () => ({ __esModule: true, getInitialPushNotification: jest.fn() }))

import { getInitialPushNotification } from '../../../native/push'
import { readOpeningNotice, takeOpeningNotice } from '../opening-notice'

const initial = jest.mocked(getInitialPushNotification)
const 공지 = { noticeId: 'a', title: '점검', body: '본문', publishedAt: '2026-09-07T12:00:00Z' }

beforeEach(async () => {
  initial.mockReset()
  initial.mockResolvedValue(null)
  await takeOpeningNotice()
})

it('먼저 읽은 쪽이 있어도 꺼내는 쪽이 같은 공지를 받고, 꺼낸 뒤에는 비어 있다', async () => {
  initial.mockResolvedValueOnce(공지)

  const [read, taken] = await Promise.all([readOpeningNotice(), takeOpeningNotice()])

  expect([read, taken, await takeOpeningNotice()]).toEqual(['a', 'a', null])
})

// 안드로이드는 화면이 붙기 전에 물으면 비어 있다고 답하고 알림을 남겨 둔다.
it('앞의 읽기가 빈 답이었으면 다시 읽는다', async () => {
  initial.mockResolvedValueOnce(null).mockResolvedValueOnce(공지)

  expect([await readOpeningNotice(), await takeOpeningNotice()]).toEqual([null, 'a'])
})

it('공지가 아닌 알림이거나 읽지 못하면 비어 있다', async () => {
  initial.mockResolvedValueOnce({ 아무거나: '값' }).mockRejectedValueOnce(new Error('native'))

  expect([await takeOpeningNotice(), await takeOpeningNotice()]).toEqual([null, null])
})
