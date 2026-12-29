/** `fixed` 판이 서는 기준 상자의 화면 좌표와 크기 */
export type FixedFrame = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>

/**
 * `element` 가 `fixed` 로 설 때의 기준 상자. 웹 페이지에서는 화면이고, `transform` 을 단 조상(화면 캔버스의 칸 상자) 안에서는 그 조상이다.
 * 부모에 기준 상자를 덮는 보이지 않는 `fixed` 상자를 잠깐 붙여 잰다. 판 자신에 붙이면 판의 그림자(`filter`)가 기준 상자가 된다
 *
 * @example const frame = fixedFrameOf(box.current)
 */
export function fixedFrameOf(element: HTMLElement): FixedFrame {
  const parent = element.parentElement
  if (parent === null) return { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight }
  const probe = document.createElement('div')
  probe.style.cssText = 'position:fixed;inset:0;visibility:hidden;pointer-events:none'
  parent.appendChild(probe)
  const { left, top, width, height } = probe.getBoundingClientRect()
  probe.remove()
  return { left, top, width, height }
}

/**
 * 기준 상자 가운데 보이는 세로 범위. 기준 상자의 위끝에서 센다. 화면 키보드가 덮은 곳은 빠진다. 기준 상자가 화면이 아니면(화면 캔버스의 칸 상자)
 * 상자 전체다. 화면인지는 폭으로 가른다. 키보드가 떠도 폭은 그대로다
 *
 * @example const visible = visibleRangeOf(fixedFrameOf(box.current))
 */
export function visibleRangeOf(frame: FixedFrame): { readonly top: number; readonly bottom: number } {
  const viewport = window.visualViewport
  if (viewport === null || viewport === undefined || Math.round(frame.width) !== document.documentElement.clientWidth) return { top: 0, bottom: frame.height }
  return { top: viewport.offsetTop, bottom: viewport.offsetTop + viewport.height }
}
