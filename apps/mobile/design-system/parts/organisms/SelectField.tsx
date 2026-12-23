/**
 * 드롭다운 organism 의 브라우저 판. 앱의 투명 `Modal` 자리에 목록을 칸 상자 안에서 칸 아래 6 에 띄우고, 화면 전체를 덮는 투명 층이 바깥
 * 누름을 받아 닫는다. 목록의 펼치는 움직임은 없고 위로 뒤집지 않는다. 처음부터 펼친 장면은 브라우저 판에만 있는 `initialOpen` 으로 그린다
 */
import { useState } from 'react'

import { listShadowOf } from '@maple-routine/core/lib/dropdown-motion'
import { boxShadowOf } from '@maple-routine/core/lib/shadow'

import type { SelectFieldProps as AppSelectFieldProps, SelectOption } from '../../../src/components/organisms/SelectField/SelectField'
import type { SelectChevron as AppSelectChevron } from '../../../src/components/organisms/SelectField/SelectField'
import { LIST_GAP_PX, triggerBoxClass } from '../../../src/components/organisms/SelectField/select-box'
import { Pressable, View } from '../../native'
import { useThemeAppearance } from '../../theme'
import { ChevronDownIcon } from '../atoms/Icon'
import { PressableCell } from '../atoms/PressableCell'
import { Text } from '../atoms/Text'

/** 앱 props 에 처음부터 펼친 장면을 더한 것 */
export type SelectFieldProps = AppSelectFieldProps & { readonly initialOpen?: boolean }

/**
 * 열리면 뒤집히는 화살표
 * @example <SelectChevron open={isOpen} />
 */
export function SelectChevron(props: Parameters<typeof AppSelectChevron>[0]): React.JSX.Element {
  return (
    <View style={{ transform: [{ rotate: props.open ? '180deg' : '0deg' }] }}>
      <ChevronDownIcon className={`h-4 w-4 ${props.className ?? 'text-text-muted'}`} strokeWidth={2} aria-hidden />
    </View>
  )
}

/** `null` 도 받는 키 */
function keyOf(value: string | null): string {
  return value ?? ''
}

/** 눌림이 칸의 여는 손잡이까지 올라가지 않게 막는 상자 */
function Contained(props: { style: React.CSSProperties; children: React.ReactNode }): React.JSX.Element {
  return (
    <div style={props.style} onClick={(event) => event.stopPropagation()}>
      {props.children}
    </div>
  )
}

/** 칸 아래에 뜬 목록과 바깥 누름을 받는 투명 층 */
function OpenList(props: { field: SelectFieldProps; close: () => void }): React.JSX.Element {
  const { field, close } = props
  const { definition } = useThemeAppearance()
  const fits = field.listFitsContent === true
  const place: React.CSSProperties =
    field.listAlign === 'end' ? { right: 0, left: fits ? undefined : 0 } : { left: 0, right: fits ? undefined : 0 }

  return (
    <>
      <div
        data-testid={`${field.testID}-backdrop`}
        aria-label={`${field.label} 목록 닫기`}
        style={{ position: 'fixed', inset: 0 }}
        onClick={(event) => {
          event.stopPropagation()
          close()
        }}
      />
      <Contained style={{ position: 'absolute', top: `calc(100% + ${LIST_GAP_PX}px)`, ...place, width: fits ? 'max-content' : undefined, minWidth: '100%' }}>
        <View style={{ borderRadius: 14, boxShadow: boxShadowOf(definition.shadowColor, listShadowOf('below')) }}>
          <View
            testID={`${field.testID}-list`}
            role="menu"
            aria-label={field.label}
            style={{ maxHeight: field.listMaxHeight }}
            className="overflow-hidden rounded-[14px] bg-surface"
          >
            <div className="rn-view" style={{ padding: 6, overflowY: 'auto' }}>
              {field.options.map((option, index) => (
                <OptionRow key={keyOf(option.value)} field={field} option={option} index={index} close={close} />
              ))}
            </div>
          </View>
        </View>
      </Contained>
    </>
  )
}

/** 목록의 보기 한 줄. 앞 보기와 묶음이 다르면 그 앞에 묶음 이름이 선다 */
function OptionRow(props: { field: SelectFieldProps; option: SelectOption; index: number; close: () => void }): React.JSX.Element {
  const { field, option, index } = props
  const isSelected = option.value === field.selected
  const opensGroup = option.group !== undefined && option.group !== field.options[index - 1]?.group
  return (
    <View>
      {opensGroup && (
        <Text
          testID={`${field.testID}-group-${option.group}`}
          className={`px-2.5 pb-1 text-11 font-bold text-text-disabled ${index === 0 ? 'pt-2.5' : 'pt-4'}`}
        >
          {option.group}
        </Text>
      )}
      <Pressable
        testID={`${field.testID}-option-${keyOf(option.value)}`}
        role="button"
        aria-label={option.label}
        onPress={() => {
          field.onSelect(option.value)
          props.close()
        }}
        className={`rounded-[10px] px-2.5 py-[9px] active:bg-card-body${isSelected ? ' bg-primary-tint' : ''}`}
      >
        {field.renderOption === undefined ? (
          <Text numberOfLines={1} className={`text-sm ${isSelected ? 'font-semibold text-primary-ink' : 'font-semibold text-text'}`}>
            {option.label}
          </Text>
        ) : (
          field.renderOption(option, isSelected)
        )}
      </Pressable>
    </View>
  )
}

export function SelectField(props: SelectFieldProps): React.JSX.Element {
  const [isOpen, setIsOpen] = useState(props.initialOpen === true)
  const open = (): void => setIsOpen(true)
  const close = (): void => setIsOpen(false)
  const selectedLabel = props.options.find((option) => option.value === props.selected)?.label ?? props.options[0]?.label ?? ''
  // 펼친 칸은 같은 상자 안의 뒤 형제보다 위에 그린다. 목록이 그 형제 위로 내려온다
  const raised = isOpen ? { zIndex: 1 } : undefined
  const list = isOpen && <OpenList field={props} close={close} />

  if (props.renderTrigger === undefined) {
    return (
      <Pressable
        testID={`${props.testID}-trigger`}
        role="button"
        aria-label={props.label}
        aria-expanded={isOpen}
        onPress={open}
        className={triggerBoxClass(props.tall === true)}
        style={raised}
      >
        <Text className="shrink-0 text-xs text-text-muted">{props.label}</Text>
        <Text numberOfLines={1} className="flex-1 text-sm font-semibold text-text">
          {selectedLabel}
        </Text>
        <SelectChevron open={isOpen} />
        {list}
      </Pressable>
    )
  }
  return (
    <PressableCell testID={`${props.testID}-trigger`} className={props.boxClassName ?? triggerBoxClass(props.tall === true)} style={raised}>
      {props.renderTrigger(open, isOpen)}
      {list}
    </PressableCell>
  )
}
