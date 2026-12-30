import { act, renderHook, waitFor } from '@testing-library/react-native'
import { QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'

import type { CachedCharacterBasicEntry } from '../../../storage/character-basic-cache'
import { queryClient } from '../../query/client'
import { queryKeys } from '../../query/keys'
import { useTrackedCharacters } from '../use-tracked-characters'

jest.mock('../../../storage/character-selection', () => ({ getTrackedCharacterOcids: jest.fn(async () => ['a', 'b']) }))

function wrapper({ children }: { children: ReactNode }): React.JSX.Element {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
}

const 채우기 = (ocid: string, name: string, expRate?: number) =>
  act(async () => {
    queryClient.setQueryData<CachedCharacterBasicEntry>(queryKeys.characterBasic(ocid), {
      profile: { name, level: 285, imageUrl: null, accessFlag: true, worldKey: 'scania', jobClass: '렌', ...(expRate === undefined ? {} : { expRate }) },
      cachedAt: '2026-12-30T00:00:00.000Z',
    })
  })

beforeEach(() => queryClient.clear())

describe('useTrackedCharacters', () => {
  // 새 기기는 점검 중에도 회차가 이름을 채운다. 한 번만 읽으면 고를 수 있는데도 빈 목록이 남아 칸이 점검 문구로 잠긴다.
  it('화면을 연 뒤에 기본 정보가 채워지면 목록에 선다', async () => {
    const { result } = await renderHook(() => useTrackedCharacters(), { wrapper })
    expect(result.current).toEqual([])

    await 채우기('a', '루디')

    await waitFor(() => expect(result.current).toEqual([{ ocid: 'a', name: '루디', level: 285, worldKey: 'scania', jobClass: '렌' }]))
  })

  // 회차마다 EXP 가 바뀐다. 목록이 새 배열이 되면 열어 둔 폼이 그때마다 다시 계산한다.
  it('목록에 없는 값만 바뀌면 같은 배열이다', async () => {
    await 채우기('a', '루디', 10)
    const { result } = await renderHook(() => useTrackedCharacters(), { wrapper })
    await waitFor(() => expect(result.current).toHaveLength(1))
    const before = result.current

    await 채우기('a', '루디', 20)
    await act(async () => undefined)

    expect(result.current).toBe(before)
  })
})
