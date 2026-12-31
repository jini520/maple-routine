/**
 * 폭이 정해진 칸에 적는 캐릭터 이름. 칸에 들면 한 줄, 넘치면 두 줄로 나눈다.
 *
 * 몇 줄로 나눌지는 기기에서 잰 폭으로 정한다(`name-lines.ts`). 재는 글자는 화면 밖의 보이지 않는 상자에 그려 폭만 읽고, 잰 폭은 글자
 * 크기마다 앱이 켜져 있는 동안 기억한다(`use-name-lines.tsx`).
 */
import { Text } from '../../atoms'
import type { NameLines } from './name-lines'
import type { NameTextStyle } from './use-name-lines'

/** 두 줄 이름의 줄 높이. 영문 아래 획과 다음 줄 위 획이 겹치지 않는 가장 작은 값이다 */
const TWO_LINE_HEIGHT = 11

/**
 * 이름. 재기 전(`lines` 가 `null`)에는 자리만 두고 숨긴다. 한 번 보였다가 줄이 바뀌면 튀어 보인다.
 *
 * @example <CharacterName name={props.name} lines={linesOf(props.name)} cellWidth={CHARACTER_LABEL_WIDTH} textStyle={NAME_TEXT} />
 */
export function CharacterName(props: {
  name: string
  lines: NameLines | null
  cellWidth: number
  textStyle: NameTextStyle
}): React.JSX.Element {
  const { lines } = props
  const { className, maxScale } = props.textStyle
  if (lines === null || lines.lines.length === 1) {
    return (
      <Text
        testID="character-name"
        numberOfLines={1}
        className={className}
        maxScale={maxScale}
        style={lines === null ? { opacity: 0 } : undefined}
      >
        {props.name}
      </Text>
    )
  }
  // 두 줄이면 글자 상자가 넓은 줄의 폭으로 줄고 두 줄이 가운데로 선다. 짧은 둘째 줄이 첫째 줄의 가운데 아래에 온다.
  // 잘리는 이름은 둘째 줄이 칸 끝에서 말줄임이 되도록 상자를 칸 폭으로 둔다.
  return (
    <Text
      testID="character-name"
      accessibilityLabel={props.name}
      numberOfLines={2}
      ellipsizeMode={lines.clipped ? 'tail' : undefined}
      className={className}
      maxScale={maxScale}
      style={{ lineHeight: TWO_LINE_HEIGHT, textAlign: 'center', ...(lines.clipped ? { width: props.cellWidth } : {}) }}
    >
      {lines.lines.join('\n')}
    </Text>
  )
}
