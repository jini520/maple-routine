/**
 * 웹 화면 묶음이 웹 부품의 `useNowMs`(`src/lib/use-now.ts`) 대신 쓰는 장면의 시각. 캔버스 화면은 한 장면이라 남은 시간 · D-day 가 실제
 * 시계를 따라 바뀌면 안 된다. 빌드 스크립트가 `src/lib/use-now` 가져오기를 이 파일로 돌린다
 */
import { createContext, useContext } from 'react'

import { useDemoNowMs } from '../../src/lib/demo-stage'

/** 캔버스 페이지 정의가 장면마다 주는 시각(epoch ms). 주지 않으면 `null` */
export const SceneClockContext = createContext<number | null>(null)

/** 장면 시각 상자 밖에서 쓰는 시각. 그리는 동안 시계를 읽으면 그릴 때마다 값이 달라져서, 문서를 연 시각 하나로 둔다 */
const OPENED_AT_MS = Date.now()

/**
 * 장면의 시각(epoch ms). 튜토리얼의 데모 화면 안이면 데모의 지금이다. 웹 부품이 넘기는 간격 인자는 받지 않는다. 장면의 시각은 흐르지 않기
 * 때문이다
 * @example const nowMs = useNowMs()
 */
export function useNowMs(): number {
  const demoNowMs = useDemoNowMs()
  const sceneNowMs = useContext(SceneClockContext)
  return demoNowMs ?? sceneNowMs ?? OPENED_AT_MS
}
