import { cardWidth, type Cards } from '../../card'
import { ADELE, KANG_EUNHO, SENA } from '../../demo'
import { View } from '../../native'
import { AddMark, CharacterRow, DragHandle, RemoveButton, RepresentativeStar } from '../../parts/organisms/CharacterRow'

/** 캐릭터 관리 시트에서 줄들을 담는 카드의 폭 */
const LIST_WIDTH = 382

function noop(): void {}

/** 선택된 층의 오른쪽 슬롯. 대표 별과 빼기 */
function Controls(props: { name: string; filled: boolean; dimmed: boolean }): React.JSX.Element {
  return (
    <View className="shrink-0 flex-row items-center">
      <RepresentativeStar label={props.name} filled={props.filled} dimmed={props.dimmed} onPress={noop} />
      <RemoveButton label={props.name} onPress={noop} />
    </View>
  )
}

export const cards: Cards = {
  CharacterRow: {
    height: 230,
    width: cardWidth(LIST_WIDTH),
    render: () => (
      <View className="gap-1.5 rounded-[14px] bg-surface p-3" style={{ width: LIST_WIDTH }}>
        <CharacterRow
          name={ADELE.name}
          level={ADELE.level}
          jobClass={ADELE.jobClass}
          worldKey={ADELE.worldKey}
          imageUrl={ADELE.imageUrl}
          leading={<DragHandle />}
          trailing={<Controls name={ADELE.name} filled dimmed={false} />}
        />
        <CharacterRow
          name={KANG_EUNHO.name}
          level={KANG_EUNHO.level}
          jobClass={KANG_EUNHO.jobClass}
          worldKey={KANG_EUNHO.worldKey}
          imageUrl={KANG_EUNHO.imageUrl}
          unavailable
          leading={<DragHandle />}
          trailing={<Controls name={KANG_EUNHO.name} filled={false} dimmed />}
        />
        <CharacterRow
          name={SENA.name}
          level={SENA.level}
          jobClass={SENA.jobClass}
          worldKey={SENA.worldKey}
          imageUrl={SENA.imageUrl}
          onPress={noop}
          trailing={<AddMark />}
        />
      </View>
    ),
  },
}
