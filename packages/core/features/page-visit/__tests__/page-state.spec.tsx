// 페이지를 떠나면 처음 값으로 돌아가는 상태와, 떠날 때 부르는 훅.
//
// 탭 화면은 떠나도 마운트돼 있다. 내비게이터가 떠났다고 알리면 이 훅들이 처음 값으로 돌린다.
import { act, renderHook } from '@testing-library/react-native'
import { useEffect, type ReactNode } from 'react'

import { PageVisitContext, usePageLeave, usePageState, usePageVisit, usePageVisitSource } from '../page-state'

let leave: () => void

function Page(props: { children: ReactNode }): React.JSX.Element {
  const [page, leavePage] = usePageVisitSource()
  useEffect(() => {
    leave = leavePage
  }, [leavePage])
  return <PageVisitContext.Provider value={page}>{props.children}</PageVisitContext.Provider>
}

describe('usePageState', () => {
  it('떠나면 처음 값으로 돌아가고, 그 렌더에서 옛 값을 한 번도 내지 않는다', async () => {
    const seen: string[] = []
    const { result } = await renderHook(
      () => {
        const state = usePageState('주간')
        seen.push(state[0])
        return state
      },
      { wrapper: Page },
    )
    await act(async () => result.current[1]('월간'))
    expect(result.current[0]).toBe('월간')

    seen.length = 0
    await act(async () => leave())
    expect(result.current[0]).toBe('주간')
    expect(new Set(seen)).toEqual(new Set(['주간']))
  })

  it('처음 값이 함수면 떠날 때 다시 계산한다', async () => {
    let today = '01-02'
    const { result } = await renderHook(() => usePageState(() => today), { wrapper: Page })
    await act(async () => result.current[1]('12-25'))

    today = '01-03'
    await act(async () => leave())
    expect(result.current[0]).toBe('01-03')
  })

  it('앞 값을 받는 함수로도 바꾼다', async () => {
    const { result } = await renderHook(() => usePageState(1), { wrapper: Page })
    await act(async () => result.current[1]((before) => before + 1))
    expect(result.current[0]).toBe(2)
  })

  // 아무것도 안 고른 화면까지 떠날 때마다 통째로 다시 그리면 되풀이할수록 앱이 느려진다.
  it('처음 값 그대로면 떠나도 다시 그리지 않는다', async () => {
    const renders = jest.fn()
    await renderHook(
      () => {
        renders()
        return usePageState('주간')
      },
      { wrapper: Page },
    )
    renders.mockClear()

    await act(async () => leave())
    expect(renders).not.toHaveBeenCalled()
  })

  it('감싸개 밖에서는 값이 그대로 남는다', async () => {
    const { result, rerender } = await renderHook(() => usePageState('주간'))
    await act(async () => result.current[1]('월간'))
    await rerender({})
    expect(result.current[0]).toBe('월간')
  })
})

describe('usePageLeave', () => {
  it('떠날 때마다 한 번, 언마운트할 때 한 번 부르고 다시 그릴 때는 부르지 않는다', async () => {
    const onLeave = jest.fn()
    const { rerender, unmount } = await renderHook(() => usePageLeave(onLeave), { wrapper: Page })
    await rerender({})
    expect(onLeave).not.toHaveBeenCalled()

    await act(async () => leave())
    expect(onLeave).toHaveBeenCalledTimes(1)

    await unmount()
    expect(onLeave).toHaveBeenCalledTimes(2)
  })

  it('처음 값으로 돌아간 렌더의 함수를 부른다', async () => {
    const seen: string[] = []
    const { result } = await renderHook(
      () => {
        const state = usePageState('이번 주')
        usePageLeave(() => seen.push(state[0]))
        return state
      },
      { wrapper: Page },
    )
    await act(async () => result.current[1]('지난주'))
    await act(async () => leave())
    expect(seen).toEqual(['이번 주'])
  })
})

describe('usePageVisit', () => {
  it('저장된 값을 마운트할 때와 떠날 때 읽게 한다', async () => {
    const load = jest.fn()
    await renderHook(
      () => {
        const visit = usePageVisit()
        useEffect(() => load(), [visit])
      },
      { wrapper: Page },
    )
    expect(load).toHaveBeenCalledTimes(1)

    await act(async () => leave())
    expect(load).toHaveBeenCalledTimes(2)
  })
})
