import { cardWidth, type Cards } from '../../card'
import { ADELE, JINGYEOK_CANNON, KANG_EUNHO } from '../../demo'
import { View } from '../../native'
import { SelectField } from '../../parts/organisms/SelectField'

/** Figma 의 칸 폭과, 펼친 목록이 아랫줄에 닿지 않는 줄 높이 */
const FIELD_WIDTH = 300
const ROW_HEIGHT = 196

const OPTIONS = [ADELE, KANG_EUNHO, JINGYEOK_CANNON].map((character) => ({ value: character.ocid, label: character.name }))

function Field(props: { tall: boolean; open: boolean }): React.JSX.Element {
  return (
    <View style={{ width: FIELD_WIDTH }}>
      <SelectField
        label="캐릭터"
        testID={`select-${props.tall ? 'tall' : 'base'}-${props.open ? 'open' : 'closed'}`}
        options={OPTIONS}
        selected={ADELE.ocid}
        onSelect={() => undefined}
        tall={props.tall}
        initialOpen={props.open}
      />
    </View>
  )
}

export const cards: Cards = {
  SelectField: {
    height: 440,
    width: cardWidth(FIELD_WIDTH * 2 + 24),
    render: () => (
      <View className="gap-6">
        {[false, true].map((tall) => (
          <View key={String(tall)} className="flex-row gap-6" style={{ height: ROW_HEIGHT }}>
            <Field tall={tall} open={false} />
            <Field tall={tall} open />
          </View>
        ))}
      </View>
    ),
  },
}
