/** 튜토리얼이 서는 곳. 앱 셸이 `BottomSheetModalProvider` 뒤에 하나를 세워 시트 위에 그린다. */
import { useTutorialStore } from '@maple-routine/core/features/tutorial/store'

import { useBootSplashDone } from '../../hooks/useBootSplashDone'
import { TutorialAsk } from './TutorialAsk'
import { TutorialLayer } from './TutorialLayer'

export function TutorialHost(): React.JSX.Element | null {
  const run = useTutorialStore((state) => state.run)
  const isHeld = useTutorialStore((state) => state.holds > 0)
  // 스플래시보다 위에 그려져서 걷힌 뒤에 선다.
  const splashDone = useBootSplashDone()

  if (run === null || isHeld || !splashDone) return null
  return run.intro === null ? <TutorialLayer key={run.page} run={run} /> : <TutorialAsk intro={run.intro} />
}
