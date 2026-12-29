/**
 * 헥사 매트릭스의 폼. `강화 종류` 줄의 세그먼트로 헥사 스킬 · 헥사 스탯을 오간다. 값과 저장할 기록은 웹 창과 같은 core
 * `useHexaMatrixForm` 이 낸다.
 *
 * 헥사 강화는 메소 대신 솔 에르다 조각을 쓴다. 필요 조각에서 교환 불가를 먼저 빼고, 보관 중인 조각 사용을 켜면 같은 메이플 ID 캐릭터의
 * 보관에서 최대한 가져온다. 헥사 스킬은 그 캐릭터의 실제 코어를 고르고, 헥사 스탯은 활성화 조각을 체크로 더하고 강화에 쓴 조각은 직접 친다.
 */
import { Image, Pressable, View } from 'react-native'

import { CellButton, CheckBox, Text } from '../../../components/atoms'
import { AmountFigure } from '../../../components/molecules/AmountFigure/AmountFigure'
import { Segment } from '../../../components/molecules/Segment/Segment'
import { SelectChevron, SelectField, type SelectOption } from '../../../components/organisms/SelectField/SelectField'
import { FRAGMENT_PRICE_QUICK_ADDS } from '@maple-routine/core/constants/domain/meso-quick-adds'
import { COUNT_QUICK_ADDS } from '@maple-routine/core/constants/domain/quick-adds'
import { TABULAR_NUMS } from '../../../constants/style/text-styles'
import { HEXA_MODES, useHexaMatrixForm } from '@maple-routine/core/features/cashbook/hexa-matrix-form'
import { useSpendSubmit } from '@maple-routine/core/features/cashbook/use-spend-submit'
import { getAssetImage, solErdaFragmentIcon } from '@maple-routine/core/lib/assets/asset-lookup'
import { spendCategoryNameOf } from '@maple-routine/core/lib/cashbook/categories'
import { hexaCoreLabel, type HexaCore } from '@maple-routine/core/lib/cashbook/hexa-matrix'
import { AmountInput, CharacterField, FIELD_CELL_CLASS, FieldCard, FieldRow, SelectRow } from '../sheet-fields'
import { type SpendFormProps } from './form-shared'
import { useHeaderSlot, useSaveSlot } from './form-slots'
import { LevelRangeGrid } from './LevelRangeGrid'

/**
 * 코어 줄 안쪽의 높이. 고르기 전(한 줄)과 고른 뒤(종류 · 스킬 이름 두 줄)가 같은 높이여야 고를 때 아래 줄들이 안 흔들린다.
 * 두 줄(종류 그림 18 · 사이 4 · 스킬 그림 22)이 들어가는 값이다.
 */
const CORE_ROW_HEIGHT = 44

/** 코어 드롭다운의 최대 높이. 줄 40 과 묶음 머리를 합쳐 여섯 줄 반쯤이 보여 아래에 더 있다는 것이 잘린 줄로 드러난다. */
const CORE_LIST_MAX_HEIGHT = 296

export function HexaMatrixForm(props: SpendFormProps): React.JSX.Element {
  const editing = props.editing !== undefined
  const form = useHexaMatrixForm(props.editing, {
    dateKey: props.dateKey,
    characters: props.characters,
    hexaStorageChecks: props.hexaStorageChecks,
    loadRememberedLevels: props.loadRememberedLevels,
    loadHexaStorages: props.loadHexaStorages,
  })
  const { saving, removing, submit, remove } = useSpendSubmit(props)
  const { mode, cores, core, range, activationFragments, allocation, useStorage, priceNeeded } = form

  useSaveSlot(props.setSave, {
    showSave: true,
    editing,
    canSave: form.canSave,
    saving,
    removing,
    onSave: () => {
      if (form.draft !== null) void submit(form.draft)
    },
    onDelete: props.onDelete === undefined ? undefined : () => void remove(),
  })

  useHeaderSlot(props.setHeader, {
    title: spendCategoryNameOf(props.category),
    dateKey: props.dateKey,
    todayDateKey: props.todayDateKey,
    earliestDateKey: props.earliestDateKey,
    onDateChange: props.onDateChange,
    onBack: editing ? undefined : props.onBack,
  })

  const coreOptions: SelectOption[] = cores.map((each) => ({
    value: each.name,
    label: each.name,
    group: each.kind.name,
  }))
  const fragmentIcon = solErdaFragmentIcon()
  const detail = form.fragmentDetail
  const left = form.left
  const fragments = form.fragments

  return (
    <>
      <FieldCard>
        <CharacterField characters={props.characters} selected={form.ocid} onSelect={form.selectCharacter} testID="spend-sheet-chain" />
        {/* 사냥 전리품 판매의 분류 줄과 같은 모양이다. 수정으로 열면 기록이 무엇이었는지가 정해져 있어 오가지 못한다. */}
        <FieldRow label="강화 종류" testID="spend-sheet-hexa-mode">
          <Segment size="sm" options={HEXA_MODES} selected={mode} onSelect={form.setMode} disabled={editing} />
        </FieldRow>

        {mode === '헥사 스킬' ? (
          <>
            <SelectField
              label="코어"
              options={coreOptions}
              selected={form.coreName}
              onSelect={form.selectCore}
              testID="spend-sheet-hexa-core"
              boxClassName={FIELD_CELL_CLASS}
              listMaxHeight={CORE_LIST_MAX_HEIGHT}
              renderTrigger={(open, isOpen) => (
                <CellButton
                  role="button"
                  aria-label="코어"
                  testID="spend-sheet-hexa-core"
                  onPress={open}
                  disabled={cores.length === 0}
                  className="flex-1 flex-row items-center gap-3"
                  style={{ height: CORE_ROW_HEIGHT }}
                >
                  <Text className="shrink-0 text-xs text-text-muted">코어</Text>
                  <View className="ml-auto shrink items-end gap-1">
                    {core === null ? (
                      <Text className="text-sm text-text-disabled">{form.ocid === null ? '캐릭터를 먼저 고르세요' : '코어 선택'}</Text>
                    ) : (
                      <>
                        {core.kind !== null && <KindChip iconAssetId={core.kind.iconAssetId} name={core.kind.name} />}
                        <CoreName core={core} iconSize={22} />
                      </>
                    )}
                  </View>
                  <SelectChevron open={isOpen} />
                </CellButton>
              )}
              renderOption={(option, isSelected) => {
                const each = cores.find((candidate) => candidate.name === option.value)
                return each === undefined ? null : <CoreName core={each} iconSize={26} selected={isSelected} />
              }}
            />
            <View className={`${FIELD_CELL_CLASS} flex-col items-stretch`}>
              <LevelRangeGrid
                min={0}
                max={core?.kind?.maxLevel ?? 30}
                range={range}
                editing={form.editingEnd}
                disabled={core === null}
                onChange={form.changeRange}
                testID="spend-sheet-hexa-level"
              />
            </View>
          </>
        ) : (
          <>
            <SelectRow
              label="스탯"
              placeholder="스탯 선택"
              options={form.stats.map((each) => ({ value: each.key, label: each.name }))}
              selected={form.statKey}
              onSelect={form.setStatKey}
              testID="spend-sheet-hexa-stat"
            />
            {/* 헥사 스탯은 초기화하고 다시 올릴 수 있어 이번 기록에 활성화가 드는지를 고른다. 비용을 모르는 스탯은 막는다. */}
            <Pressable
              role="checkbox"
              aria-checked={form.activation}
              aria-disabled={activationFragments === undefined}
              disabled={activationFragments === undefined}
              testID="spend-sheet-hexa-activation"
              onPress={form.toggleActivation}
              className={`${FIELD_CELL_CLASS} ${activationFragments === undefined ? 'opacity-40' : ''}`}
            >
              <CheckBox checked={form.activation && activationFragments !== undefined} />
              <Text className="text-sm font-semibold text-text">이번 기록에 활성화 포함</Text>
              <Text
                className={`ml-auto text-sm ${form.activation ? 'font-bold text-primary-ink' : 'text-text-disabled'}`}
                style={TABULAR_NUMS}
              >
                {activationFragments === undefined ? '' : `+${activationFragments.toLocaleString()}개`}
              </Text>
            </Pressable>
            <FieldRow label="강화에 쓴 조각">
              <AmountInput
                testID="spend-sheet-hexa-enhance"
                label="강화에 쓴 조각"
                context="솔 에르다 조각"
                icon="fragment"
                unit="개"
                chips={COUNT_QUICK_ADDS}
                value={form.enhanceText}
                onChange={form.setEnhanceText}
              />
              <Text className="ml-1 text-xs text-text-muted">개</Text>
            </FieldRow>
          </>
        )}
      </FieldCard>

      <FieldCard>
        <View className={FIELD_CELL_CLASS} testID="spend-sheet-hexa-fragments">
          {fragmentIcon !== null && <Image source={fragmentIcon} resizeMode="contain" style={{ width: 24, height: 24 }} />}
          <View className="min-w-0 shrink gap-0.5">
            <Text className="text-xs text-text-muted">필요 조각</Text>
            {detail !== null && <Text className="text-11 text-text-muted">{detail}</Text>}
          </View>
          {/* 교환 불가와 보관 몫을 뺀 수다. 줄인 수와 원래 수 사이(4)가 줄의 다른 칸 사이(12)보다 좁아야 한 값으로 읽힌다. */}
          <View className="ml-auto flex-row items-baseline gap-1">
            <Text testID="spend-sheet-hexa-fragment-count" className="text-lg font-bold text-text" style={TABULAR_NUMS}>
              {left === null ? '-' : left.toLocaleString()}
            </Text>
            {fragments !== null && left !== fragments && (
              <Text
                testID="spend-sheet-hexa-fragment-original"
                className="text-sm text-text-disabled line-through"
                style={TABULAR_NUMS}
              >
                {fragments.toLocaleString()}
              </Text>
            )}
          </View>
          <Text className="text-xs text-text-muted">개</Text>
        </View>
        <FieldRow label="교환 불가">
          <AmountInput
            testID="spend-sheet-hexa-untradable"
            label="교환 불가"
            context="이벤트로 얻은 교환 불가 솔 에르다 조각"
            icon="fragment"
            unit="개"
            chips={COUNT_QUICK_ADDS}
            value={form.untradableText}
            onChange={form.setUntradableText}
          />
          <Text className="ml-1 text-xs text-text-muted">개</Text>
        </FieldRow>
        {/* 교환 불가처럼 필요 조각을 줄이는 칸이라 바로 아래에 둔다. 꺼져 있어도 켜면 가져올 개수를 흐리게 보인다. */}
        <Pressable
          role="checkbox"
          aria-checked={useStorage}
          testID="spend-sheet-hexa-use-storage"
          onPress={form.toggleUseStorage}
          className={FIELD_CELL_CLASS}
        >
          <View className="flex-row items-center gap-2">
            <CheckBox checked={useStorage} />
            <Text className="text-xs text-text-muted">보관 중인 조각 사용</Text>
          </View>
          <Text
            testID="spend-sheet-hexa-storage-taken"
            className={`ml-auto text-sm ${useStorage ? 'font-bold text-primary-ink' : 'text-text-disabled'}`}
            style={TABULAR_NUMS}
          >
            {allocation === null ? '-' : `${allocation.taken.toLocaleString()}개`}
          </Text>
        </Pressable>
        <FieldRow label="개당 가격">
          {useStorage && (
            <Pressable
              role="checkbox"
              aria-label="보관 중인 조각도 지출로 기록하기"
              aria-checked={form.storageAsSpend}
              testID="spend-sheet-hexa-storage-as-spend"
              onPress={form.toggleStorageAsSpend}
              hitSlop={8}
              className="flex-row items-center gap-2"
            >
              <CheckBox checked={form.storageAsSpend} />
              <Text className="text-11 text-text-muted">{'보관 중인 조각도\n지출로 기록하기'}</Text>
            </Pressable>
          )}
          <AmountInput
            testID="spend-sheet-hexa-price"
            label="개당 가격"
            context="솔 에르다 조각 · 개당"
            icon="meso"
            unit="메소"
            reading
            chips={FRAGMENT_PRICE_QUICK_ADDS}
            value={form.priceText}
            onChange={form.setPriceText}
            disabled={!priceNeeded}
          />
          <Text className={`ml-1 text-xs text-text-muted${priceNeeded ? '' : ' opacity-40'}`}>메소</Text>
        </FieldRow>
      </FieldCard>

      <AmountFigure value={form.amount} unit="메소" testID="spend-sheet-amount" />
    </>
  )
}

/** 코어 종류 그림과 이름. 닫힌 줄의 위쪽 줄이다. */
function KindChip(props: { iconAssetId: string; name: string }): React.JSX.Element {
  const icon = getAssetImage(props.iconAssetId)
  return (
    <View className="flex-row items-center gap-1">
      {icon !== null && <Image source={icon} resizeMode="contain" style={{ width: 18, height: 18 }} />}
      <Text className="text-11 text-text-muted">{props.name}</Text>
    </View>
  )
}

/** 코어의 스킬 그림과 첫 스킬 이름. 여러 스킬을 묶은 코어는 `외 n` 을 붙여 한 줄에 둔다. */
function CoreName(props: { core: HexaCore; iconSize: number; selected?: boolean }): React.JSX.Element {
  const icon = getAssetImage(props.core.iconAssetId)
  const { first, more } = hexaCoreLabel(props.core.name)
  return (
    <View className="flex-row items-center gap-1.5">
      {icon !== null && <Image source={icon} resizeMode="contain" style={{ width: props.iconSize, height: props.iconSize }} />}
      <Text
        numberOfLines={1}
        className={`shrink text-sm ${
          props.selected === true ? 'font-semibold text-primary-ink' : props.selected === false ? 'text-text' : 'font-semibold text-text'
        }`}
      >
        {first}
      </Text>
      {more > 0 && (
        <Text className="rounded-full bg-control-track px-1.5 py-px text-chip-sm font-semibold text-text-muted">{`외 ${more}`}</Text>
      )}
    </View>
  )
}
