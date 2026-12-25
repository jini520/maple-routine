/**
 * 하위 페이지 아래에 고정하는 버튼 바의 브라우저 판. 화면 아래 끝에 서고 하단 안전영역은 그리는 기기의 값을 먹는다. 앱의 `onLayout` 자리에서
 * 그린 바의 높이를 재 넘긴다
 */
import { useLayoutEffect, useRef, type ReactNode } from 'react'

import { DESIGN_BOTTOM_SAFE_AREA_PX, useDesignLayout } from '../../device'

export function SettingsActionBar(props: {
  testID: string
  /** 잰 바 높이. 그만큼 콘텐츠 아래를 비워야 마지막 행이 바 뒤에 숨지 않는다 */
  onHeight: (px: number) => void
  children: ReactNode
}): React.JSX.Element {
  const box = useRef<HTMLDivElement>(null)
  const { onHeight } = props
  const { bodyInsetPx } = useDesignLayout()
  useLayoutEffect(() => {
    if (box.current !== null) onHeight(box.current.offsetHeight)
  }, [onHeight])

  return (
    <div
      ref={box}
      data-testid={props.testID}
      className="rn-view absolute inset-x-0 bottom-0 bg-bg px-4 pt-3"
      style={{ paddingBottom: DESIGN_BOTTOM_SAFE_AREA_PX + 12, paddingLeft: 16 + bodyInsetPx, paddingRight: 16 + bodyInsetPx }}
    >
      {props.children}
    </div>
  )
}
