/**
 * 쿼리의 기본값. react-query 는 브라우저가 오프라인이면 기기 DB 만 읽는 쿼리까지 연결될 때까지 미룬다. 그러면 보스 수입이 옮긴 기간에
 * 앞 기간의 금액을 보인다.
 */
import { onlineManager } from '@tanstack/react-query'

import { queryClient } from '../client'

afterEach(() => onlineManager.setOnline(true))

it('오프라인이어도 미루지 않고 읽는다', async () => {
  onlineManager.setOnline(false)

  await expect(queryClient.fetchQuery({ queryKey: ['device'], queryFn: async () => 'read' })).resolves.toBe('read')
})

it('다시 연결되면 보는 화면의 오래된 쿼리를 다시 받는다', () => {
  expect(queryClient.defaultQueryOptions({ queryKey: ['server'] }).refetchOnReconnect).toBe(true)
})
