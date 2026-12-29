/**
 * 대표 캐릭터 동작 그림을 받고 잇는 훅들의 브라우저 판. 넥슨의 동작 그림은 밖의 주소라 캔버스가 받지 않아서, 그림을 받지 않고 끝난
 * 값을 곧바로 낸다. 다 받은 적이 없으니 준비는 늘 거짓이고 움직이지 않아서, 부르는 쪽은 기본 그림 한 장으로 선다
 */
import type { LookFrame } from '@maple-routine/core/types/figure-motion'

import type { FigureStep } from '@maple-routine/core/features/figure-motion/steps'
import type * as App from '../../../../src/app/today/widgets/useFigureStep'

/** 앱 판과 같은 이름의 그림 캐시 정책. 브라우저는 그림을 받지 않아 읽는 곳이 없다 */
export const FIGURE_CACHE_POLICY = 'memory-disk'

/** 그림을 전부 받았는지. 캔버스는 받지 않아 늘 거짓. 인자는 앱 판과 같다 */
export const useLookFramesReady: typeof App.useLookFramesReady = () => false

/** 지금 그림과, 깔아 둘 그림들 */
export interface FigureSteps {
  step: FigureStep | null
  /** 이번 계획과 다음 계획이 쓰는 그림 */
  layers: LookFrame[]
}

const STOPPED: FigureSteps = { step: null, layers: [] }

/** 고른 행동의 지금 그림. 캔버스는 움직이지 않아 늘 멈춘 값. 인자는 앱 판과 같다 */
export const useFigureSteps: (...args: Parameters<typeof App.useFigureSteps>) => FigureSteps = () => STOPPED

/** 고른 값의 그림을 다 받았는지. 캔버스는 받지 않아 늘 거짓. 인자는 앱 판과 같다 */
export const useFigureReady: typeof App.useFigureReady = () => false
