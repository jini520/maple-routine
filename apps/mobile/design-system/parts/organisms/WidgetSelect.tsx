/**
 * 위젯 제목 줄의 드롭다운 버튼 organism 의 브라우저 판. 목록은 브라우저 판 `SelectField` 가 버튼 오른쪽 끝에 맞춰 가장 긴 보기의 폭으로
 * 띄운다. 처음부터 펼친 장면은 브라우저 판에만 있는 `initialOpen` 으로 그린다
 */
import type { WidgetSelectOption, WidgetSelectProps } from '../../../src/components/organisms/WidgetSelect/WidgetSelect'
import { ICON_SIZE } from '../../../src/components/organisms/WidgetSelect/option-icon'
import { imageUri } from '../../image'
import { Pressable, View } from '../../native'
import { Text } from '../atoms/Text'
import { SelectChevron, SelectField } from './SelectField'

/** 그림과 이름 한 줄. 닫힌 칸과 목록 줄이 같은 모양이다 */
function OptionLine(props: { option: WidgetSelectOption | undefined; iconTestID: string; textClassName: string }): React.JSX.Element {
  const icon = props.option?.icon
  return (
    <View className="min-w-0 shrink flex-row items-center gap-1">
      {icon != null && <img data-testid={props.iconTestID} src={imageUri(icon)} alt="" style={{ width: ICON_SIZE, height: ICON_SIZE, objectFit: 'contain' }} />}
      <Text numberOfLines={1} className={`shrink ${props.textClassName}`}>
        {props.option?.label ?? ''}
      </Text>
    </View>
  )
}

export function WidgetSelect(props: WidgetSelectProps & { readonly initialOpen?: boolean }): React.JSX.Element {
  const selected = props.options.find((option) => option.value === props.selected)
  const hasIcon = props.options.some((option) => option.icon != null)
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
      listMaxHeight={props.listMaxHeight}
      renderOption={
        hasIcon
          ? (option, isSelected) => (
              <OptionLine
                option={props.options.find((each) => each.value === option.value)}
                iconTestID={`${props.testID}-option-${option.value ?? ''}-icon`}
                textClassName={`text-sm font-semibold ${isSelected ? 'text-primary-ink' : 'text-text'}`}
              />
            )
          : undefined
      }
      boxClassName={`min-w-0 shrink rounded-lg ${props.onPage === true ? 'bg-surface' : 'bg-card-inset'}`}
      renderTrigger={(open, isOpen) => (
        <Pressable role="button" aria-label={props.label} aria-expanded={isOpen} onPress={open} className="flex-row items-center gap-0.5 py-1 pl-2 pr-1.5">
          <OptionLine option={selected} iconTestID={`${props.testID}-icon`} textClassName="text-xs font-semibold text-text" />
          <SelectChevron open={isOpen} />
        </Pressable>
      )}
    />
  )
}
