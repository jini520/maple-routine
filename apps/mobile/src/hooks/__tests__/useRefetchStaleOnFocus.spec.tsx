// 화면에 포커스가 올 때 만료된 쿼리를 다시 받는 훅. 받는 중인 조회는 끊지 않는다. 스케줄 회차는 끊어도 넥슨 조회가 멈추지 않아서,
// 끊고 다시 받으면 같은 회차가 두 번 돈다.
import { NavigationContext } from '@react-navigation/native'
import { QueryObserver } from '@tanstack/react-query'
import { render, waitFor } from '@testing-library/react-native'

import { queryClient } from '@maple-routine/core/features/query/client'

import { useRefetchStaleOnFocus } from '../useRefetchStaleOnFocus'
import { 초점가짜 } from './screen-focus-fake'

const KEY = ['refetch-stale-on-focus-probe'] as const

function Probe(): null {
  useRefetchStaleOnFocus(KEY)
  return null
}

afterEach(() => {
  queryClient.removeQueries({ queryKey: KEY })
})

it('받는 중인 조회가 있으면 포커스가 와도 끊고 다시 받지 않는다', async () => {
  let finish: (value: string) => void = () => undefined
  const queryFn = jest
    .fn<Promise<string>, []>()
    .mockResolvedValueOnce('처음')
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve
        }),
    )
    .mockResolvedValue('끊고 다시')
  queryClient.mount()
  const stop = new QueryObserver(queryClient, { queryKey: KEY, queryFn, staleTime: 0 }).subscribe(() => undefined)
  await waitFor(() => expect(queryClient.getQueryData(KEY)).toBe('처음'))
  const running = queryClient.fetchQuery({ queryKey: KEY, queryFn, staleTime: 0 }).catch(() => undefined)
  const 가짜 = 초점가짜(false)
  await render(
    <NavigationContext.Provider value={가짜.navigation as never}>
      <Probe />
    </NavigationContext.Provider>,
  )

  await 가짜.보내기('focus')
  finish('이어서')
  await running
  stop()
  queryClient.unmount()

  expect([queryFn.mock.calls.length, queryClient.getQueryData(KEY)]).toEqual([2, '이어서'])
})
