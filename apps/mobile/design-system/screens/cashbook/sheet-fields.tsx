/**
 * 수입 · 지출 시트가 함께 쓰는 폼 부품의 브라우저 판. 칸 상자 · 라벨 줄 · 고르개 · 스테퍼를 앱과 같은 클래스로 그린다.
 *
 * 앱은 금액 · 글자 · 메모 칸을 누르면 입력 카드를, 날짜를 누르면 달력을 연다. 브라우저 판은 둘 다 열지 않는다. 드롭다운은 브라우저
 * `SelectField` 로 펼치고, 스테퍼의 `+` · `−` 는 값을 바꾼다
 */
import { useCharacterPlaceholder } from '@maple-routine/core/features/cashbook/use-character-placeholder'
import { mesoTextOf, mesoValueOf } from '@maple-routine/core/lib/meso-input/meso-pad'

import { characterDecorOf, characterOptions, ownerOptions } from '../../../src/app/cashbook/character-options'
import type {
  AmountInput as AppAmountInput,
  CharacterField as AppCharacterField,
  FieldCard as AppFieldCard,
  FieldRow as AppFieldRow,
  MemoInput as AppMemoInput,
  OwnerField as AppOwnerField,
  QuantityStepper as AppQuantityStepper,
  SelectRow as AppSelectRow,
  TextField as AppTextField,
} from '../../../src/app/cashbook/sheet-fields'
import type { SelectOption } from '../../../src/components/organisms/SelectField/SelectField'
import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import { Pressable, View } from '../../native'
import { Text } from '../../parts/atoms/Text'
import { DateSelect } from '../../parts/molecules/DateSelect'
import { MemoField } from '../../parts/molecules/MemoField'
import { Stepper } from '../../parts/molecules/Stepper'
import { SelectChevron, SelectField } from '../../parts/organisms/SelectField'
import { HeldNotes, SelectValue } from './select-value'

function noop(): void {}

/**
 * 머리의 날짜 고르개. 달력 아이콘 · 날짜 · 화살표 알약
 * @example <SheetDateField dateKey="2026-11-26" testID="income-sheet-date" />
 */
export function SheetDateField(props: { dateKey: string; testID: string }): React.JSX.Element {
  return <DateSelect dateKey={props.dateKey} label="적는 날" onPress={noop} testID={props.testID} />
}

/** 폼 칸 하나의 상자. `FieldRow` 와 직접 그리는 칸이 같은 값을 쓴다 */
export const FIELD_CELL_CLASS = 'min-h-11 flex-row items-center gap-3 rounded-[10px] bg-card-inset px-3 py-2'

/**
 * 폼의 칸을 담는 테두리 없는 카드
 * @example <FieldCard><FieldRow label="획득 메소">{값}</FieldRow></FieldCard>
 */
export function FieldCard(props: Parameters<typeof AppFieldCard>[0]): React.JSX.Element {
  return (
    <View testID={props.testID} className="gap-1 rounded-[14px] bg-surface p-1.5">
      {props.children}
    </View>
  )
}

/**
 * 목록에서 값 하나를 고르는 칸. 칸 이름 · 고른 값 · 펼침 화살표가 한 줄
 * @example <SelectRow testID="income-sheet-chain" label="캐릭터" placeholder="캐릭터 선택" options={options} selected={ocid} onSelect={setOcid} />
 */
export function SelectRow(props: Parameters<typeof AppSelectRow>[0]): React.JSX.Element {
  const chosen = props.selected === null ? undefined : props.options.find((option) => option.value === props.selected)
  const { decorOf } = props
  const renderOption =
    props.renderOption ??
    (decorOf === undefined
      ? undefined
      : (option: SelectOption, isSelected: boolean) => {
          const decor = option.value === null ? null : decorOf(option.value)
          const id = `${props.testID}-option-${option.value ?? ''}`
          return (
            <View className="flex-row items-center gap-2">
              <SelectValue
                testID={id}
                label={option.label}
                decor={decor}
                tone={isSelected ? 'selected' : option.value === null ? 'muted' : 'option'}
              />
              {decor?.listNotes != null && <HeldNotes testID={`${id}-note`} notes={decor.listNotes} selected={isSelected} />}
            </View>
          )
        })
  return (
    <SelectField
      label={props.label}
      options={props.options}
      selected={props.selected}
      onSelect={props.onSelect}
      testID={props.testID}
      renderOption={renderOption}
      boxClassName={`${FIELD_CELL_CLASS} flex-col items-stretch gap-2`}
      renderTrigger={(open, isOpen) => (
        <>
          <Pressable
            testID={`${props.testID}-open`}
            role="button"
            aria-label={props.label}
            onPress={open}
            className="min-h-7 flex-row items-center gap-3"
          >
            <Text className="shrink-0 text-xs text-text-muted">{props.label}</Text>
            {decorOf === undefined ? (
              <Text
                testID={`${props.testID}-value`}
                numberOfLines={1}
                className={`flex-1 text-right text-sm ${chosen === undefined ? 'text-text-disabled' : 'font-semibold text-text'}`}
              >
                {chosen?.label ?? props.placeholder}
              </Text>
            ) : (
              <View className="min-w-0 flex-1 flex-row justify-end">
                <SelectValue
                  testID={`${props.testID}-value`}
                  nameTestID={`${props.testID}-value`}
                  label={chosen?.label ?? props.placeholder}
                  decor={chosen?.value == null ? null : decorOf(chosen.value)}
                  tone={chosen === undefined ? 'muted' : 'value'}
                />
              </View>
            )}
            <SelectChevron open={isOpen} />
          </Pressable>
          {props.below}
        </>
      )}
    />
  )
}

/**
 * 목록 맨 앞에 `선택 안함` 이 서는 캐릭터 칸
 * @example <CharacterField testID="spend-sheet-character" characters={characters} selected={ocid} onSelect={setOcid} />
 */
export function CharacterField(props: Parameters<typeof AppCharacterField>[0]): React.JSX.Element {
  const placeholder = useCharacterPlaceholder(props.characters.length)
  return (
    <SelectRow
      testID={props.testID}
      label="캐릭터"
      placeholder={placeholder}
      options={characterOptions(props.characters)}
      selected={props.selected}
      onSelect={props.onSelect}
      decorOf={characterDecorOf(props.characters)}
    />
  )
}

/**
 * 기록을 붙일 캐릭터나 메이플 ID 를 고르는 칸. `선택 안함` 이 없다
 * @example <OwnerField testID="income-sheet-owner" characters={characters} accounts={accounts} selected={owner} onSelect={setOwner} />
 */
export function OwnerField(props: Parameters<typeof AppOwnerField>[0]): React.JSX.Element {
  const placeholder = useCharacterPlaceholder(props.characters.length + props.accounts.length)
  return (
    <SelectRow
      testID={props.testID}
      label="캐릭터"
      placeholder={placeholder}
      options={ownerOptions(props.characters, props.accounts)}
      selected={props.selected}
      onSelect={props.onSelect}
      decorOf={characterDecorOf(props.characters)}
    />
  )
}

/**
 * 금액을 받는 칸. 값만 오른쪽에 서고 빈 칸은 자리표시자가 흐리게 선다
 * @example <AmountInput testID="income-sheet-hunt-meso" label="획득 메소" value="1100000000" onChange={setMeso} />
 */
export function AmountInput(props: Parameters<typeof AppAmountInput>[0]): React.JSX.Element {
  const empty = props.value === ''
  const disabled = props.disabled === true
  return (
    <Pressable
      testID={props.testID}
      role="button"
      aria-label={props.label}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={noop}
      className={`h-5 flex-1${disabled ? ' opacity-40' : ''}`}
    >
      <Text className={`text-right text-sm ${empty ? 'text-text-disabled' : 'font-semibold text-text'}`} style={TABULAR_NUMS}>
        {empty ? (props.placeholder ?? '0') : mesoValueOf(props.value).toLocaleString()}
      </Text>
    </Pressable>
  )
}

/**
 * 글자를 받는 칸. 값을 오른쪽 정렬로 한 줄에 세운다
 * @example <TextField testID="income-sheet-name" label="내용" placeholder="내용" value={name} onChange={setName} />
 */
export function TextField(props: Parameters<typeof AppTextField>[0]): React.JSX.Element {
  const empty = props.value === ''
  return (
    <Pressable testID={props.testID} role="button" aria-label={props.label} onPress={noop} className="h-5 flex-1">
      <Text numberOfLines={1} className={`text-right text-sm ${empty ? 'text-text-disabled' : 'font-semibold text-text'}`}>
        {empty ? props.placeholder : props.value}
      </Text>
    </Pressable>
  )
}

/**
 * 아이템 구매 · 판매 시트의 메모 칸
 * @example <MemoInput testID="income-sheet-memo" memo={memo} onChange={setMemo} />
 */
export function MemoInput(props: Parameters<typeof AppMemoInput>[0]): React.JSX.Element {
  return <MemoField testID={props.testID} memo={props.memo} onPress={noop} />
}

/**
 * 라벨–값 칸 하나. 값 자리가 남은 폭을 갖고 오른쪽에 붙는다
 * @example <FieldRow label="판매 대금">{값}</FieldRow>
 */
export function FieldRow(props: Parameters<typeof AppFieldRow>[0]): React.JSX.Element {
  return (
    <View testID={props.testID} className={FIELD_CELL_CLASS}>
      <Text testID={props.labelTestID} className="shrink-0 text-xs text-text-muted">
        {props.label}
      </Text>
      <View className="flex-1 flex-row items-center justify-end">{props.children}</View>
    </View>
  )
}

/**
 * 수량 스테퍼. `+` · `−` 로 하나씩 오르내린다
 * @example <QuantityStepper testID="income-sheet-sojae" label="소재" value="4" onChange={setSojae} />
 */
export function QuantityStepper(props: Parameters<typeof AppQuantityStepper>[0]): React.JSX.Element {
  return (
    <Stepper
      size="sm"
      testID={props.testID}
      label={props.label}
      value={mesoValueOf(props.value)}
      max={props.max}
      onChange={(next) => props.onChange(mesoTextOf(next))}
      onPressValue={noop}
    />
  )
}
