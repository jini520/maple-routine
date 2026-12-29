import { isTabletLayout, type ScreenLayout } from '../../../lib/resolve-screen-layout'

/** 태블릿의 기간 이동 줄 폭. 본문 폭을 다 쓰면 두 화살표가 화면 양 끝으로 벌어진다. */
const TABLET_STEPPER_WIDTH_PX = 400

/** 기간 이동 줄이 스스로 정하는 폭. 폰은 놓인 폭을 채우므로 없다 */
export function stepperWidthStyle(layout: Pick<ScreenLayout, 'kind'>): { width: number } | undefined {
  return isTabletLayout(layout) ? { width: TABLET_STEPPER_WIDTH_PX } : undefined
}
