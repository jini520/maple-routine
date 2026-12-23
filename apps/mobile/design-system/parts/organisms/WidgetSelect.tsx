/**
 * 위젯 제목 줄의 드롭다운 버튼 organism 의 브라우저 판. 목록은 브라우저 판 `SelectField` 가 버튼 오른쪽 끝에 맞춰 가장 긴 보기의 폭으로
 * 띄운다. 처음부터 펼친 장면은 브라우저 판에만 있는 `initialOpen` 으로 그린다
 */
import type { WidgetSelectProps } from '../../../src/components/organisms/WidgetSelect/WidgetSelect'
import { CellButton } from '../atoms/PressableCell'
import { Text } from '../atoms/Text'
import { SelectChevron, SelectField } from './SelectField'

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
      boxClassName="min-w-0 shrink rounded-lg bg-card-inset"
      renderTrigger={(open, isOpen) => (
        <CellButton role="button" aria-label={props.label} aria-expanded={isOpen} onPress={open} className="flex-row items-center gap-0.5 py-1 pl-2 pr-1.5">
          <Text numberOfLines={1} className="shrink text-xs font-semibold text-text">
            {selected?.label ?? ''}
          </Text>
          <SelectChevron open={isOpen} />
        </CellButton>
      )}
    />
  )
}
