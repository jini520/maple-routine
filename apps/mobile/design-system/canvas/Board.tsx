/**
 * 캔버스 화면 하나를 그리는 부품. 열 머리와, 칸마다 이름 줄과 그 테마로 그린 그림을 `boardLayout` 이 정한 자리에 놓는다
 */
import { DesignDeviceContext } from '../device'
import { boardLayout, LABEL_HEIGHT, type Board as BoardDefinition } from './layout'
import { ThemeScope } from './ThemeScope'

/**
 * 캔버스 화면. 바탕은 Figma 섹션처럼 옅은 회색이다
 * @example <Board board={TODAY.rows[1][0]} />
 */
export function Board({ board }: { readonly board: BoardDefinition }): React.JSX.Element {
  const layout = boardLayout(board)
  return (
    <div className="canvas-board relative" style={{ width: layout.width, height: layout.height }}>
      {layout.captions.map((caption) => (
        <p key={`caption-${caption.text}`} className="canvas-label absolute" style={{ left: caption.x, top: caption.y, height: LABEL_HEIGHT }}>
          {caption.text}
        </p>
      ))}
      {layout.cells.map((cell) => (
        <div key={cell.key} className="absolute" style={{ left: cell.x, top: cell.y, width: cell.width }}>
          <p className="canvas-label" style={{ height: LABEL_HEIGHT }}>
            {cell.label}
          </p>
          <ThemeScope
            theme={cell.theme}
            className="relative flex flex-col overflow-hidden bg-bg"
            style={{ width: cell.width, height: cell.height, color: 'var(--color-text)' }}
          >
            <DesignDeviceContext.Provider value={cell.device ?? 'phone'}>{cell.render()}</DesignDeviceContext.Provider>
          </ThemeScope>
        </div>
      ))}
    </div>
  )
}
