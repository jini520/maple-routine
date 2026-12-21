/**
 * 웹 캔버스 화면 하나를 그리는 부품. 열 머리와, 칸마다 이름 줄과 그 테마로 그린 그림을 `boardLayout` 이 정한 자리에 놓는다
 */
import { boardLayout, LABEL_HEIGHT, type Board as BoardDefinition } from './layout'
import { ThemeScope } from './ThemeScope'

/**
 * 캔버스 화면. 바탕은 Figma 섹션처럼 옅은 회색이다. 칸 상자의 `transform` 은 화면에 붙는 것(`fixed` 인 인벤토리 가방)이 캔버스 화면이 아니라
 * 칸을 기준으로 서게 한다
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
            frame={cell.frame === undefined ? undefined : { kind: cell.frame, width: cell.width }}
            className="relative overflow-hidden"
            style={{ width: cell.width, height: cell.height, transform: 'translateZ(0)' }}
          >
            {cell.render()}
          </ThemeScope>
        </div>
      ))}
    </div>
  )
}
