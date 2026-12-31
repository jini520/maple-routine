/**
 * 폭이 정해진 칸에 적는 캐릭터 이름 molecule 의 브라우저 판. 칸에 들면 한 줄, 넘치면 두 줄이다. 이름을 나누는 규칙은 앱의 `name-lines` 를 읽고,
 * 폭은 보이지 않는 상자에 그린 글자를 브라우저에서 잰다. 캔버스에는 기기 글자 크기 설정이 없어 배수는 1 이다
 */
import { useLayoutEffect, useRef, useState } from 'react'

import type { CharacterName as AppCharacterName } from '../../../src/components/molecules/CharacterName/CharacterName'
import { CELL_REFERENCE_TEXT, nameLinesOf, nameMeasureTexts, type NameLines } from '../../../src/components/molecules/CharacterName/name-lines'
import type { NameTextStyle, useNameLines as appUseNameLines } from '../../../src/components/molecules/CharacterName/use-name-lines'
import { Text } from '../atoms/Text'

/** 두 줄 이름의 줄 높이. 영문 아래 획과 다음 줄 위 획이 겹치지 않는 가장 작은 값이다 */
const TWO_LINE_HEIGHT = 11
/** 재는 상자의 폭. 가장 넓은 이름도 한 줄로 재도록 넉넉히 */
const PROBE_WIDTH = 1000

/**
 * 폭을 잴 글자들을 그리는 보이지 않는 상자. 크기가 0 인 상자가 잘라서 화면과 배치에 아무것도 남기지 않는다.
 * 글자마다 `data-text` 를 단 상자가 그 글자 폭만큼 줄어든다. 상자의 ref 는 `ref` 가 아닌 `probeRef` 로 받는다. 캔버스가 그리는
 * React 18 은 함수 부품에 단 `ref` 를 props 로 넘기지 않는다
 */
function WidthProbe({
  texts,
  textStyle,
  probeRef,
}: {
  texts: readonly string[]
  textStyle: NameTextStyle
  probeRef: React.Ref<HTMLDivElement>
}): React.JSX.Element {
  return (
    <div
      ref={probeRef}
      aria-hidden
      style={{ position: 'absolute', left: 0, top: 0, width: 0, height: 0, overflow: 'hidden', pointerEvents: 'none' }}
    >
      <div style={{ width: PROBE_WIDTH, display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
        {texts.map((text) => (
          <div key={text} data-text={text}>
            <Text testID="character-name-probe" numberOfLines={1} className={textStyle.className}>
              {text}
            </Text>
          </div>
        ))}
      </div>
    </div>
  )
}

/** 이름들을 칸 폭에서 나눈 줄. `probe` 를 화면에 함께 놓아야 폭을 잰다 */
export function useNameLines(...[names, textStyle, fixedWidth]: Parameters<typeof appUseNameLines>): ReturnType<typeof appUseNameLines> {
  const probe = useRef<HTMLDivElement>(null)
  const [widths, setWidths] = useState<ReadonlyMap<string, number>>(() => new Map())

  const reference = fixedWidth === undefined ? [CELL_REFERENCE_TEXT] : []
  const texts = [...new Set([...reference, ...names.flatMap(nameMeasureTexts)])]
  const textsKey = texts.join('\n')
  // 글자가 바뀌면 다시 재고, 글꼴이 실려 재는 상자의 폭이 바뀌어도 다시 잰다.
  useLayoutEffect(() => {
    const node = probe.current
    if (node === null) return
    const items = [...node.querySelectorAll<HTMLElement>('[data-text]')]
    const observer = new ResizeObserver(() =>
      setWidths(new Map(items.map((item) => [item.dataset.text ?? '', item.getBoundingClientRect().width]))),
    )
    for (const item of items) observer.observe(item)
    return () => observer.disconnect()
  }, [textsKey])

  const cellWidth = fixedWidth ?? widths.get(CELL_REFERENCE_TEXT)
  return {
    cellWidth,
    linesOf: (name): NameLines | null =>
      cellWidth === undefined || nameMeasureTexts(name).some((text) => !widths.has(text))
        ? null
        : nameLinesOf(name, cellWidth, (text) => widths.get(text) ?? Infinity),
    probe: <WidthProbe texts={texts} textStyle={textStyle} probeRef={probe} />,
  }
}

/**
 * 이름. 재기 전에는 자리만 두고 숨긴다. 한 번 보였다가 줄이 바뀌면 튀어 보인다
 * @example <CharacterName name={props.name} lines={linesOf(props.name)} cellWidth={CHARACTER_LABEL_WIDTH} textStyle={NAME_TEXT} />
 */
export function CharacterName(props: Parameters<typeof AppCharacterName>[0]): React.JSX.Element {
  const { lines } = props
  const { className } = props.textStyle
  if (lines === null || lines.lines.length === 1) {
    return (
      <Text testID="character-name" numberOfLines={1} className={className} style={lines === null ? { opacity: 0 } : undefined}>
        {props.name}
      </Text>
    )
  }
  // 두 줄이면 글자 상자가 넓은 줄의 폭으로 줄고 두 줄이 가운데로 선다. 짧은 둘째 줄이 첫째 줄의 가운데 아래에 온다.
  // 잘리는 이름은 둘째 줄이 칸 끝에서 말줄임이 되도록 상자를 칸 폭으로 둔다.
  return (
    <Text
      testID="character-name"
      aria-label={props.name}
      numberOfLines={2}
      className={className}
      style={{ lineHeight: TWO_LINE_HEIGHT, textAlign: 'center', ...(lines.clipped ? { width: props.cellWidth } : {}) }}
    >
      {lines.lines.join('\n')}
    </Text>
  )
}
