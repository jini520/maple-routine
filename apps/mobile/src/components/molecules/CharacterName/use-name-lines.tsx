import { useState } from 'react'

import { useTextScale } from '../../../theme/text-scale'
import { CELL_REFERENCE_TEXT, nameLinesOf, nameMeasureTexts, type NameLines } from './name-lines'
import { measuredWidths, widthKeyOf } from './name-widths'
import { WidthProbe } from './WidthProbe'

/** 이름 글자의 모양. 재는 글자와 보이는 글자가 같아야 폭이 맞는다 */
export interface NameTextStyle {
  className: string
  maxScale?: number
}

/**
 * 이름들을 칸 폭에서 나눈 줄. `probe` 를 화면에 함께 놓아야 폭을 잰다.
 *
 * @param fixedWidth 칸 폭이 정해져 있을 때. 없으면 같은 글자 크기의 한글 네 글자 폭이다
 * @returns `cellWidth` 와 `linesOf` 의 값은 재기 전이면 비어 있다
 * @example
 * const { linesOf, probe } = useNameLines([props.name], NAME_TEXT, CHARACTER_LABEL_WIDTH)
 */
export function useNameLines(
  names: readonly string[],
  textStyle: NameTextStyle,
  fixedWidth?: number,
): { cellWidth: number | undefined; linesOf: (name: string) => NameLines | null; probe: React.JSX.Element | null } {
  const scale = useTextScale(textStyle.maxScale)
  const [, setMeasuredCount] = useState(0)
  const widthOf = (text: string): number | undefined => measuredWidths.get(widthKeyOf(textStyle.className, scale, text))

  const reference = fixedWidth === undefined ? [CELL_REFERENCE_TEXT] : []
  const missing = [...new Set([...reference, ...names.flatMap(nameMeasureTexts)])].filter((text) => widthOf(text) === undefined)
  const cellWidth = fixedWidth ?? widthOf(CELL_REFERENCE_TEXT)

  return {
    cellWidth,
    linesOf: (name) =>
      cellWidth === undefined || nameMeasureTexts(name).some((text) => widthOf(text) === undefined)
        ? null
        : nameLinesOf(name, cellWidth, (text) => widthOf(text) ?? Infinity),
    probe:
      missing.length === 0 ? null : (
        <WidthProbe texts={missing} textStyle={textStyle} scale={scale} onDone={() => setMeasuredCount((count) => count + 1)} />
      ),
  }
}
