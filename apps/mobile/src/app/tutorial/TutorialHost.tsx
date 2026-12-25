/**
 * 튜토리얼이 서는 곳. 앱 셸이 `BottomSheetModalProvider` 뒤에 하나를 세워 시트 위에 그린다.
 *
 * RN `Modal` 은 따로 창을 띄워 셸의 것이 그 뒤로 숨는다. 그 안을 가리켜야 하는 메뉴는 자기 안에 하나를 더 세우고, 나중에 선 것만 그린다.
 */
import { useEffect, useId } from 'react'
import { create } from 'zustand'

import { useTutorialStore } from '@maple-routine/core/features/tutorial/store'

import { useBootSplashDone } from '../../hooks/useBootSplashDone'
import { TutorialLayer } from './TutorialLayer'

const useHosts = create<{ ids: readonly string[] }>()(() => ({ ids: [] }))

export function TutorialHost(): React.JSX.Element | null {
  const id = useId()
  const run = useTutorialStore((state) => state.run)
  const isHeld = useTutorialStore((state) => state.holds > 0)
  const isFront = useHosts((state) => state.ids.at(-1) === id)
  // 스플래시보다 위에 그려져서 걷힌 뒤에 선다.
  const splashDone = useBootSplashDone()

  useEffect(() => {
    useHosts.setState(({ ids }) => ({ ids: [...ids, id] }))
    return () => useHosts.setState(({ ids }) => ({ ids: ids.filter((each) => each !== id) }))
  }, [id])

  return run === null || isHeld || !isFront || !splashDone ? null : <TutorialLayer key={run.page} run={run} />
}
