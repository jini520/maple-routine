/**
 * 위젯 제목 줄 오른쪽의 드롭다운 버튼. 고른 보기의 이름과 ▾ 를 `card-inset` 칸(반경 8)에 담는다.
 *
 * 버튼과 목록은 폭이 같다. 버튼은 모든 보기의 이름을 목록 줄과 같은 글자로 높이 0 에 품어 가장 긴 이름의 목록 줄 폭으로 서고,
 * 그 폭이 100 보다 좁으면 100 이다. 누르면 버튼 바로 아래에, 버튼 오른쪽 끝에 맞춰 `SelectField` 의 목록이 그 폭으로 뜬다.
 * 제목 줄에 자리가 모자라 버튼이 줄면 목록은 가장 긴 이름의 폭을 지킨다.
 *
 * @example
 * <WidgetSelect label="공유 컨텐츠 메이플 ID" testID="shared-maple-id-select" options={options} selected={id} onSelect={select} />
 */

import { View } from 'react-native'

import { CellButton, Text } from '../../atoms'
import { SelectChevron, SelectField } from '../SelectField/SelectField'

/** 목록 줄(`SelectField` 의 기본 줄)의 이름 글자. 버튼이 이 글자로 폭을 재므로 갈리면 버튼과 목록의 폭이 갈린다 */
const OPTION_LABEL_CLASS = 'text-sm font-semibold'

export interface WidgetSelectOption {
  value: string
  label: string
}

export interface WidgetSelectProps {
  /** 읽어 주는 이름 */
  label: string
  options: readonly WidgetSelectOption[]
  selected: string
  onSelect: (value: string) => void
  /** 트리거와 목록을 집는 이름의 뿌리 */
  testID: string
}

export function WidgetSelect(props: WidgetSelectProps): React.JSX.Element {
  const selected = props.options.find((option) => option.value === props.selected)
  return (
    <SelectField
      label={props.label}
      options={props.options}
      selected={props.selected}
      onSelect={(value) => {
        if (value !== null) props.onSelect(value)
      }}
      testID={props.testID}
      listAlign="end"
      listFitsContent
      boxClassName="min-w-[100px] shrink rounded-lg bg-card-inset"
      renderTrigger={(open, isOpen) => (
        <CellButton
          role="button"
          aria-label={props.label}
          aria-expanded={isOpen}
          onPress={open}
          className="flex-row items-center gap-0.5 py-1 pl-2 pr-1.5"
        >
          {/* `flex-1` 은 기준 폭이 0 이라 품은 이름의 폭이 버튼 폭에 들지 않는다. 늘고 주는 것만 준다. */}
          <View className="min-w-0 shrink grow">
            <Text testID={`${props.testID}-label`} numberOfLines={1} className="text-xs font-semibold text-text">
              {selected?.label ?? ''}
            </Text>
            <View testID={`${props.testID}-sizer`} aria-hidden className="h-0 overflow-hidden">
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
