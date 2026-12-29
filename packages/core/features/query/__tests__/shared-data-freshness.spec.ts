// 모두에게 같은 답인 서버 데이터(공지 목록 · 직접 완료를 연 보스 · MASPI · 아이템 시세)를 다시 받는 때.
//
// 받은 지 5분 안에는 화면에 다시 들어서도 앱으로 돌아와도 받지 않는다. 들어설 때마다 받으면 같은 답을 접속한 기기 수만큼 되풀이해
// 받고, 그 요청이 운영 서버 요청의 3분의 1 이었다.
import { dehydrate, focusManager, hydrate, QueryObserver, type QueryObserverOptions } from '@tanstack/react-query'

jest.mock('../../../server/market', () => ({
  __esModule: true,
  fetchMaspi: jest.fn(async () => ({ kind: 'ok', etag: '"e"', body: {} })),
  fetchMarketItems: jest.fn(async () => ({ kind: 'ok', etag: '"e"', body: {} })),
  fetchMarketItem: jest.fn(async () => ({ kind: 'ok', etag: '"e"', body: {} })),
}))
jest.mock('../../../server/manual-completion', () => ({ __esModule: true, fetchManualCompletionBosses: jest.fn(async () => []) }))
jest.mock('../../notice/notice-feed', () => ({ __esModule: true, receiveNoticeKind: jest.fn(async () => []) }))
jest.mock('../../../storage/notice-banner', () => ({ __esModule: true, keepDismissedNotices: jest.fn(async () => undefined) }))

import { fetchManualCompletionBosses } from '../../../server/manual-completion'
import { fetchMarketItem, fetchMarketItems, fetchMaspi } from '../../../server/market'
import { manualCompletionOptions, refreshManualCompletion } from '../../manual-completion/query'
import { marketItemOptions, marketItemsOptions, maspiOptions, refreshMaspi } from '../../market/query'
import { receiveNoticeKind } from '../../notice/notice-feed'
import { noticesOptions, refreshNoticeKinds } from '../../notice/notice-query'
import { expireRestoredServerData, queryClient } from '../client'
import { SHARED_DATA_STALE_MS } from '../freshness'
import { shouldPersistQuery } from '../persist'

const NOW = new Date('2026-12-28T03:00:00.000Z')
const CASES: [string, () => unknown, jest.Mock][] = [
  ['공지 목록', () => noticesOptions('event'), receiveNoticeKind as jest.Mock],
  ['직접 완료를 연 보스', () => manualCompletionOptions, fetchManualCompletionBosses as jest.Mock],
  ['MASPI', maspiOptions, fetchMaspi as jest.Mock],
  ['아이템 시세 목록', marketItemsOptions, fetchMarketItems as jest.Mock],
  ['아이템 시세 하나', () => marketItemOptions('item-a'), fetchMarketItem as jest.Mock],
]

const settle = async (): Promise<void> => {
  for (let i = 0; i < 5; i += 1) await jest.advanceTimersByTimeAsync(0)
}

beforeEach(() => {
  jest.useFakeTimers()
  jest.setSystemTime(NOW)
  jest.clearAllMocks()
  queryClient.clear()
  queryClient.mount()
  focusManager.setFocused(true)
})

afterEach(() => {
  queryClient.unmount()
  focusManager.setFocused(undefined)
  jest.useRealTimers()
})

it.each(CASES)('%s: 받은 지 5분 안에는 화면에 다시 들어서도 앱으로 돌아와도 받지 않고, 5분이 지나면 받는다', async (_name, optionsOf, fetcher) => {
  const options = optionsOf() as QueryObserverOptions
  const stop = new QueryObserver(queryClient, options).subscribe(() => undefined)
  await settle()
  /** 화면에 다시 들어서고, 앱이 백그라운드에 갔다 돌아온다 */
  const visitAgain = async (): Promise<void> => {
    await queryClient.refetchQueries({ queryKey: options.queryKey, stale: true, type: 'active' })
    focusManager.setFocused(false)
    focusManager.setFocused(true)
    await settle()
  }

  jest.setSystemTime(NOW.getTime() + SHARED_DATA_STALE_MS - 1)
  await visitAgain()
  const fresh = fetcher.mock.calls.length
  jest.setSystemTime(NOW.getTime() + SHARED_DATA_STALE_MS)
  await visitAgain()
  stop()

  expect([fresh, fetcher.mock.calls.length]).toEqual([1, 2])
})

// 보기만 하는 데이터는 사용자가 새로 고친다는 것이 5분의 전제다.
it('당겨서 새로 고치면 5분 안이어도 받는다', async () => {
  await queryClient.fetchQuery(noticesOptions('event'))
  await queryClient.fetchQuery(manualCompletionOptions)
  await queryClient.fetchQuery(maspiOptions())

  await Promise.all([refreshNoticeKinds(['event']), refreshManualCompletion(), refreshMaspi()])

  expect([receiveNoticeKind, fetchManualCompletionBosses, fetchMaspi].map((fetcher) => (fetcher as jest.Mock).mock.calls.length)).toEqual([2, 2, 2])
})

// 기기에 남겨 둔 답은 받은 시각까지 함께 돌아온다. 그대로 두면 앱을 다시 켜거나 브라우저를 새로 고쳐도 5분 안에는 받지 않는다.
it('저장된 캐시를 올린 뒤에는 5분 안에 받은 것이어도 처음 보일 때 한 번 받는다', async () => {
  await queryClient.fetchQuery(maspiOptions())
  const saved = dehydrate(queryClient, { shouldDehydrateQuery: shouldPersistQuery })
  queryClient.clear()

  hydrate(queryClient, saved)
  await expireRestoredServerData()
  const stop = new QueryObserver(queryClient, maspiOptions()).subscribe(() => undefined)
  await settle()
  stop()

  expect(fetchMaspi).toHaveBeenCalledTimes(2)
})
