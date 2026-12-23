/**
 * 위젯 제목 줄의 드롭다운 버튼 organism 의 브라우저 판. 버튼은 모든 보기의 이름을 목록 줄과 같은 글자로 높이 0 에 품어 가장 긴
 * 이름의 목록 줄 폭(최소 120)으로 서고, 목록은 브라우저 판 `SelectField` 가 버튼 오른쪽 끝에 맞춰 그 폭으로 띄운다. 처음부터 펼친
 * 장면은 브라우저 판에만 있는 `initialOpen` 으로 그린다
 */
import type { WidgetSelectProps } from '../../../src/components/organisms/WidgetSelect/WidgetSelect'
import { View } from '../../native'
import { CellButton } from '../atoms/PressableCell'
import { Text } from '../atoms/Text'
import { SelectChevron, SelectField } from './SelectField'

/** 목록 줄의 이름 글자. 앱 부품과 같아야 버튼과 목록의 폭이 같다 */
const OPTION_LABEL_CLASS = 'text-sm font-semibold'

export function WidgetSelect(props: WidgetSelectProps & { readonly initialOpen?: boolean }): React.JSX.Element {
  const selected = props.options.find((option) => option.value === props.selected)
  return (
    <SelectField
      label={props.label}
      options={props.options}
      selected={props.selected}
      initialOpen={props.initialOpen}
      onSelect={(value) => {
        if (value !== null) props.onSelect(value)
      }}
      testID={props.testID}
      listAlign="end"
      listFitsContent
      boxClassName="min-w-[120px] shrink rounded-lg bg-card-inset"
      renderTrigger={(open, isOpen) => (
        <CellButton role="button" aria-label={props.label} aria-expanded={isOpen} onPress={open} className="flex-row items-center gap-0.5 py-1 pl-2 pr-1.5">
          <View className="min-w-0 shrink grow">
            <Text numberOfLines={1} className="text-xs font-semibold text-text">
              {selected?.label ?? ''}
            </Text>
            <View aria-hidden className="h-0 overflow-hidden">
              {props.options.map((option) => (
                <Text key={option.value} numberOfLines={1} className={OPTION_LABEL_CLASS}>
                  {option.label}
                </Text>
              ))}
            </View>
          </View>
          <SelectChevron open={isOpen} />
        </CellButton>
      )}
    />
  )
}
