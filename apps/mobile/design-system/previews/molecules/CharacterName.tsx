import type { Cards } from '../../card'
import { View } from '../../native'
import { CharacterName, useNameLines } from '../../parts/molecules/CharacterName'

const NAMES = ['세나', '아델아델', '다섯글자명', '여섯글자이름', 'abcdefghijkl', '가나다라마바사아자차카타'] as const
const TEXT = { className: 'text-10 font-semibold text-text' }

/** 칸 폭 40. 한 줄 · 반에서 나눈 두 줄 · 둘째 줄을 자른 두 줄 */
function Names(): React.JSX.Element {
  const { linesOf, probe } = useNameLines(NAMES, TEXT, 40)
  return (
    <View className="flex-row flex-wrap items-start gap-4">
      {NAMES.map((name) => (
        <View key={name} className="items-center rounded-[6px] bg-card-inset py-1" style={{ width: 40 }}>
          <CharacterName name={name} lines={linesOf(name)} cellWidth={40} textStyle={TEXT} />
        </View>
      ))}
      {probe}
    </View>
  )
}

export const cards: Cards = {
  CharacterName: { height: 90, render: () => <Names /> },
}
