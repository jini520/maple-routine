/**
 * 칸 상자 누르개 atom 의 브라우저 판. 상자를 누르면 안쪽 `CellButton` 이 맡긴 누름을 불러, 카드에서도 칸 이름이나 여백을 눌러 연다
 *
 * 앱처럼 상자는 스크린 리더에 안 읽히고 안쪽 값 누르개만 읽힌다. 누르는 동안의 모양은 그리지 않는다
 */
import { createContext, useContext, useEffect, useRef } from 'react'

import type { CellButtonProps, PressableCellProps } from '../../../src/components/atoms/PressableCell/PressableCell'
import { Pressable } from '../../native'

type CellPress = () => void

// 캔버스는 React 18 로 그려 함수 부품에 단 `ref` 를 넘기지 않는다. 브라우저 판은 `ref` 를 받지 않는다.
type BrowserCellProps = Omit<PressableCellProps, 'ref'>
type BrowserButtonProps = Omit<CellButtonProps, 'ref'>

const CellPressContext = createContext<{ current: CellPress | null } | null>(null)

export function PressableCell({ onPress, children, ...rest }: BrowserCellProps): React.JSX.Element {
  const registered = useRef<CellPress | null>(null)
  return (
    <CellPressContext.Provider value={registered}>
      <Pressable {...rest} onPress={() => (onPress ?? registered.current)?.()}>
        {children}
      </Pressable>
    </CellPressContext.Provider>
  )
}

export function CellButton({ onPress, ...rest }: BrowserButtonProps): React.JSX.Element {
  const cellRef = useContext(CellPressContext)
  const blocked = rest.disabled === true || onPress === undefined
  useEffect(() => {
    if (cellRef === null) return
    cellRef.current = blocked ? null : (onPress ?? null)
    return () => {
      cellRef.current = null
    }
  })
  return <Pressable {...rest} onPress={onPress === undefined ? undefined : () => onPress()} />
}
