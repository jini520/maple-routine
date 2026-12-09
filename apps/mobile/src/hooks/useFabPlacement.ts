import { resolveBottomBarSpace } from '../lib/bottom-bar-metrics'
import { resolveFabPlacement, type FabPlacement } from '../lib/fab-metrics'
import { useBottomSafeAreaPx } from '../lib/safe-area'
import { useScreenLayout } from '../lib/screen-layout'
import { useBarBottomEdge } from './useBarBottomEdge'

/**
 * 탭 화면에 선 FAB 의 자리를 내는 훅. 바가 없는 하위 페이지에 놓을 일이 생기면 그때 가른다.
 */
export function useFabPlacement(): FabPlacement {
  const layout = useScreenLayout()
  const bottomSafeAreaPx = useBottomSafeAreaPx()
  const barEdge = useBarBottomEdge()

  return resolveFabPlacement({
    layout,
    bottomSafeAreaPx,
    barSpacePx: resolveBottomBarSpace(layout, barEdge).spacePx,
  })
}
