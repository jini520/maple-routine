// 저장된 캐시를 올린 뒤의 일. 공지 목록 · MASPI · 아이템 시세는 받은 시각까지 함께 돌아와서, 그대로 두면 앱을 다시 켜도 받은 지 5분
// 안에는 받지 않는다. 앱을 켜는 것은 지금 상태를 보겠다는 뜻이라 서버 데이터만 만료로 표시한다.
import { dehydrate, QueryClient, useQuery } from '@tanstack/react-query'
import { render, waitFor } from '@testing-library/react-native'
import { Text } from 'react-native'

import { queryClient } from '@maple-routine/core/features/query/client'
import { SHARED_DATA_STALE_MS } from '@maple-routine/core/features/query/freshness'
import { QUERY_CACHE_BUSTER } from '@maple-routine/core/features/query/persist'

import { QueryCacheProvider } from '../QueryCacheProvider'

const SERVER_KEY = ['query-cache-provider-probe', 'server'] as const
const NEXON_KEY = ['query-cache-provider-probe', 'nexon'] as const

/** 방금 받은 서버 쿼리와 넥슨 쿼리가 하나씩 든 저장된 캐시 */
function mockSavedCache(): string {
  const saved = new QueryClient()
  saved.setQueryData(SERVER_KEY, '저장된 서버 값')
  saved.setQueryData(NEXON_KEY, '저장된 넥슨 값')
  saved.getQueryCache().find({ queryKey: SERVER_KEY })?.setOptions({ meta: { persist: true, source: 'server' } })
  saved.getQueryCache().find({ queryKey: NEXON_KEY })?.setOptions({ meta: { persist: true, source: 'nexon' } })
  return JSON.stringify({ buster: QUERY_CACHE_BUSTER, timestamp: Date.now(), clientState: dehydrate(saved) })
}

jest.mock('@maple-routine/core/storage/query-cache', () => ({
  getQueryCache: jest.fn(async () => mockSavedCache()),
  setQueryCache: jest.fn(async () => undefined),
  removeQueryCache: jest.fn(async () => undefined),
}))
// 회차를 만료로 표시하는 일과 옛 캐시 옮기기는 이 시험이 보는 것이 아니다. 기기 저장소가 필요하다.
jest.mock('@maple-routine/core/features/schedule-sync/schedule-query', () => ({ onQueryCacheRestored: jest.fn(async () => undefined) }))
jest.mock('@maple-routine/core/features/mvp-grade/character-list', () => ({ dropLegacyCharacterLists: jest.fn() }))

afterEach(() => {
  queryClient.clear()
})

it('저장된 캐시에서 올린 서버 데이터는 받은 지 5분 안이어도 처음 보일 때 한 번 받고, 넥슨 데이터는 저장된 값을 그대로 쓴다', async () => {
  const fetchServer = jest.fn(async () => '새 서버 값')
  const fetchNexon = jest.fn(async () => '새 넥슨 값')
  function Probe(): React.JSX.Element {
    const server = useQuery({
      queryKey: SERVER_KEY,
      queryFn: fetchServer,
      staleTime: SHARED_DATA_STALE_MS,
      meta: { persist: true, source: 'server' },
    })
    const nexon = useQuery({
      queryKey: NEXON_KEY,
      queryFn: fetchNexon,
      staleTime: SHARED_DATA_STALE_MS,
      meta: { persist: true, source: 'nexon' },
    })
    return <Text>{`${server.data ?? '없음'} · ${nexon.data ?? '없음'}`}</Text>
  }

  const view = await render(
    <QueryCacheProvider>
      <Probe />
    </QueryCacheProvider>,
  )
  await waitFor(() => expect(view.getByText('새 서버 값 · 저장된 넥슨 값')).toBeTruthy())

  expect([fetchServer.mock.calls.length, fetchNexon.mock.calls.length]).toEqual([1, 0])
})
