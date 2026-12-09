/**
 * 브라우저 판이 지금 시각 대신 읽는 장면의 시각. 캔버스 화면은 한 장면이라 남은 시간 · D-day 가 실제 시계를 따라 바뀌면 안 된다
 */
import { createContext, useContext } from 'react'

/** 캔버스 페이지 정의가 장면마다 주는 시각(epoch ms). 주지 않으면 `null` */
export const SceneClockContext = createContext<number | null>(null)

/** 장면 시각 상자 밖에서 쓰는 시각. 그리는 동안 시계를 읽으면 그릴 때마다 값이 달라져서, 문서를 연 시각 하나로 둔다 */
const OPENED_AT_MS = Date.now()

/**
 * 장면의 시각(epoch ms). 장면 시각 상자 안이면 그 시각이고, 밖이면 문서를 연 시각
 * @example const nowMs = useSceneNow()
 */
export function useSceneNow(): number {
  return useContext(SceneClockContext) ?? OPENED_AT_MS
}
