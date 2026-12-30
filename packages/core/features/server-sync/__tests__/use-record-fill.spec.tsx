/**
 * 히스토리 · 거래 내역 · 인벤토리가 열릴 때 그 묶음을 받는 훅. 받기 전에 그리면 기록이 없는 것으로 보인다.
 */
import { act, renderHook, waitFor } from '@testing-library/react-native'
import type { ReactNode } from 'react'

import { QuerySubscribedContext } from '../../query/subscription'
import { useRecordScopeStore } from '../scope'
import { useRecordFill } from '../use-record-fill'

jest.mock('../fill', () => ({ tryFillRecords: jest.fn() }))
const { tryFillRecords: fillMock } = jest.requireMock('../fill') as Record<string, jest.Mock>

const NEED = { weeks: [], whole: ['cashbook', 'drops'] as const }

beforeEach(() => {
  useRecordScopeStore.setState({ scope: { from: '2026-12-24', weeks: [], whole: ['cashbook'] } })
  fillMock.mockReset().mockImplementation(async () => {
    useRecordScopeStore.setState({ scope: { from: '2026-12-24', weeks: [], whole: ['cashbook', 'drops'] } })
    return true
  })
})

it('받지 않은 묶음만 받고, 받으면 그린다', async () => {
  const { result } = await renderHook(() => useRecordFill(NEED))

  await waitFor(() => expect(result.current.state).toBe('ready'))
  expect(fillMock).toHaveBeenCalledTimes(1)
  expect(fillMock).toHaveBeenCalledWith({ weeks: [], whole: ['drops'] })
})

it('받지 못하면 실패이고 스스로 되풀이하지 않는다. 다시 시도하면 다시 받는다', async () => {
  fillMock.mockResolvedValueOnce(false)
  const { result } = await renderHook(() => useRecordFill(NEED))
  await waitFor(() => expect(result.current.state).toBe('failed'))
  expect(fillMock).toHaveBeenCalledTimes(1)

  await act(async () => result.current.retry())

  await waitFor(() => expect(result.current.state).toBe('ready'))
  expect(fillMock).toHaveBeenCalledTimes(2)
})

it('화면이 보이지 않는 동안에는 받지 않는다', async () => {
  const { result } = await renderHook(() => useRecordFill(NEED), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QuerySubscribedContext.Provider value={false}>{children}</QuerySubscribedContext.Provider>
    ),
  })

  expect(result.current.state).toBe('loading')
  expect(fillMock).not.toHaveBeenCalled()
})
