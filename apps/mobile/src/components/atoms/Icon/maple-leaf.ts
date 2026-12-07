/**
 * 단풍잎 마크의 **경로와 격자**. `MapleLeaf` 가 이것으로 그린다.
 *
 * 그림을 그리는 컴포넌트의 곁 파일이다(배지 색 표를 `variants.ts` 로
 * 가른 것과 같은 자리). 좌표는 웹과 함께 쓰려고 `packages/tokens` 에 있다.
 */
import { LEAF_RATIO, LEAF_VIEW_BOX } from '@maple-routine/tokens/icon-paths'

import type { SvgGrid } from './icon-base'

export { MAPLE_LEAF_PATH } from '@maple-routine/tokens/icon-paths'

/**
 * 잎이 사는 격자. **정사각이 아니다**. 여섯 자리가 `viewBox` 와 130/127 을 각자 적고 있었고,
 * 그중 하나(`EmptyState`)는 비율을 미리 계산한 값(`42×43`)을 박아 두고 있었다.
 */
export const LEAF_GRID: SvgGrid = { viewBox: LEAF_VIEW_BOX, ratio: LEAF_RATIO }
