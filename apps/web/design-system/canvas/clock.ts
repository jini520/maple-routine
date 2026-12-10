/**
 * 웹 화면 묶음이 웹 부품의 `useNowMs`(`src/lib/use-now.ts`) 대신 쓰는 장면의 시각. 캔버스 화면은 한 장면이라 남은 시간 · D-day 가 실제
 * 시계를 따라 바뀌면 안 된다. 빌드 스크립트가 `src/lib/use-now` 가져오기를 이 파일로 돌린다
 */
import { createContext, useContext } from 'react'

/** 캔버스 페이지 정의가 장면마다 주는 시각(epoch ms). 주지 않으면 `null` */
export const SceneClockContext = createContext<number | null>(null)

/** 장면 시각 상자 밖에서 쓰는 시각. 그리는 동안 시계를 읽으면 그릴 때마다 값이 달라져서, 문서를 연 시각 하나로 둔다 */
const OPENED_AT_MS = Date.now()

/**
 * 장면의 시각(epoch ms). 웹 부품의 `useNowMs` 와 같은 꼴이고 간격은 쓰지 않는다
 * @example const nowMs = useNowMs(1000)
 */
export function useNowMs(_intervalMs: number): number {
  return useContext(SceneClockContext) ?? OPENED_AT_MS
}
