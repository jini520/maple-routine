/**
 * 수입 기록 시트의 껍데기. 분류가 안 바꾸는 것만 여기 있다.
 *
 * 제목 · 날짜 · 1차의 분류 카드 · 사냥의 `입력 방식` 줄이 전부이고 그 아래는 분류별 폼(`income/`)이
 * 든다. 다른 분류로 옮기면 폼이 언마운트되므로 고른 값이 함께 사라진다. **옮길 때 무엇을 지울까가 규칙이 아니라 기본값이다.**
 *
 * 여기 서는 것은 손입력 수익뿐이다. 보스 드롭은 안 들어온다. 이미 보스 수익 탭이 기록하고, 두
 * 곳에서 적으면 같은 판매가 두 벌이 된다.
 *
 * 뼈대는 지출 시트와 같다. 한 곳을 고치면 두 시트가 같이 고쳐진다.
 *
 * @see docs/features/cashbook.md 정책
 */
import { useState } from 'react'
import { Pressable, View } from 'react-native'

import { ChevronLeftIcon, Text } from '../../components/atoms'
import { Segment } from '../../components/molecules/Segment/Segment'
import { BottomSheet } from '../../components/organisms/BottomSheet/BottomSheet'
import type { MesoRateLoad } from '@maple-routine/core/features/cashbook/meso-rate'
import type { LastHunts } from '@maple-routine/core/storage/last-hunts'
import type { TypedMesoRates } from '@maple-routine/core/storage/typed-meso-rates'
import type { SheetAccount } from '@maple-routine/core/features/cashbook/account-names'
import {
  ACCOUNT_INCOME_CATEGORY_KEYS,
  INCOME_CATEGORY_KEYS,
  incomeCategoryNameOf,
  incomePickerCategories,
  type IncomeCategoryKey,
} from '@maple-routine/core/lib/cashbook/categories'
import type { HuntInputMode, IncomeRecord } from '@maple-routine/core/storage/income'
import { useTutorialPage } from '@maple-routine/core/features/tutorial/use-tutorial-page'
import { useInDemo } from '../../lib/demo-stage'
import { useTutorialLayout } from '../tutorial/use-tutorial-layout'
import { CategoryPicker } from './CategoryPicker'
import { FieldRow, SheetDateField } from './sheet-fields'
import { EtcForm } from './income/EtcForm'
import type { HeldLootLoaders, HeldStandIn } from '@maple-routine/core/features/cashbook/hunt-loot-sale-form'
import type { HuntLootKind } from '@maple-routine/core/lib/cashbook/hunt-loot'
import { HuntLootSaleForm } from './income/HuntLootSaleForm'
import { HuntCalculatorForm } from './income/HuntCalculatorForm'
import { HuntHandsForm } from './income/HuntHandsForm'
import { ItemSaleForm } from './income/ItemSaleForm'
import { HuntManualForm } from './income/HuntManualForm'
import { SaveRow, type IncomeDraft, type IncomeFormProps, type SaveSlot, type SheetCharacter } from './income/form-shared'
import type { HuntFloorLoaders } from '@maple-routine/core/features/cashbook/hunt-fragments'

export type { IncomeDraft } from './income/form-shared'

/**
 * 시트가 화면에서 받는 것. 사냥 전리품 판매의 보유 조회 둘(`HeldLootLoaders`)과, 수정으로 연 사냥 기록의 최소 개수 조회 둘
 * (`HuntFloorLoaders`)도 화면이 넘긴다.
 */
export interface IncomeSheetProps extends HeldLootLoaders, HuntFloorLoaders {
  dateKey: string
  /**
   * 고를 수 있는 캐릭터. 화면이 읽어서 넘긴다(시트는 `storage/` 를 모른다). 비어 있고 메이플 ID 도
   * 없으면 고를 것이 없어 저장할 수 없다.
   *
   * `level` 은 사냥 계산기가 쓴다. 지역 목록을 거르고 레벨 차이 페널티를 낸다. 캐시에 없으면
   * `null` 이고 그때는 페널티 없이 계산하며 그 사실을 화면이 말한다.
   */
  characters: readonly SheetCharacter[]
  /** 추적 캐릭터가 속한 메이플 ID. 메이플 ID 를 고를 수 있는 분류의 폼에만 넘긴다. 화면이 읽어서 넘긴다. */
  accounts: readonly SheetAccount[]
  /**
   * 마지막으로 쓴 메소마켓 시세. 기타를 메포로 적을 때의 기본값이다. 지출 시트와 같은
   * 계약이라 화면이 한 값을 두 시트에 그대로 넘긴다.
   */
  lastPointRate: number | null
  /** 오늘. 머리의 날짜를 이 날 뒤로 못 옮긴다. 화면이 읽어서 넘긴다. */
  todayDateKey: string
  /** 머리의 날짜를 이 날 앞으로 못 옮긴다. 가계부 화면이 갈 수 있는 가장 이른 날이다. */
  earliestDateKey: string
  /** 캐릭터의 메소 획득량을 읽어 오는 콜백. 시트는 `nexon/` 도 `storage/` 도 모른다. 사냥 폼만 쓴다. */
  loadMesoRate: (ocid: string) => Promise<MesoRateLoad>
  /** 캐릭터별 마지막 사냥. 사냥 계산기에서 캐릭터를 고르면 그 몫이 선다. 화면이 읽어서 넘긴다. */
  lastHunts: LastHunts
  /** 캐릭터별 친 메소 획득량. 사냥 계산기 · 핸즈에서 캐릭터를 고르면 넥슨 값과 견준다. 화면이 읽어서 넘긴다. */
  typedMesoRates: TypedMesoRates
  /**
   * 고칠 기록. 있으면 **수정 모드**다. 머리와 버튼 글자가 갈리고 삭제가 선다.
   */
  editing?: IncomeRecord
  /** 데모 화면이 적어 두고 여는 새 기록의 분류와 값 */
  seed?: { category: IncomeCategoryKey; record: IncomeRecord }
  /** 이 분류로 바로 연다. 분류 고르개와 되돌아가는 누르개가 없다. 인벤토리가 사냥 조각을 팔 때 쓴다 */
  startCategory?: IncomeCategoryKey
  /** 사냥 전리품 판매에서 처음에 골라진 칸. 인벤토리가 사냥 코어를 팔 때 쓴다 */
  startLootKind?: HuntLootKind
  /** 사냥 전리품 판매의 대표 캐릭터 줄이 함께 세는 뺀 캐릭터. 인벤토리가 사냥 칸을 팔 때 쓴다 */
  standIn?: HeldStandIn
  onDelete?: () => void | Promise<void>
  /** 던지면 **안 닫는다**. 친 것을 잃지 않는다. 실패를 말하는 것은 화면 몫이다(토스트). */
  onSave: IncomeFormProps['onSave']
  /** 여러 건을 한 번에. 사냥 전리품 판매가 아이템마다 한 줄씩 적는다. 계약은 `onSave` 와 같다. */
  onSaveMany: (drafts: readonly IncomeDraft[]) => void | Promise<void>
  onClose: () => void
}

export function IncomeSheet(props: IncomeSheetProps): React.JSX.Element {
  const inDemo = useInDemo()
  const tutorialLayout = useTutorialLayout()
  const editing = props.editing !== undefined
  /**
   * 무엇을 적나. `null` 이면 **아직 안 골랐다**이고 그때 이 시트는 분류 고르개다.
   *
   * 수정으로 열면 기록이 정하므로 고르는 단계를 건너뛴다. 분류를 바꾸면 그 기록은 다른 것이
   * 되고, 무엇이었는지는 제목이 이미 말한다.
   */
  const [category, setCategory] = useState<IncomeCategoryKey | null>(
    props.editing?.category ?? props.startCategory ?? props.seed?.category ?? null,
  )
  /**
   * 어느 날에 적히나. 시트를 연 날로 시작하고 머리에서 바꾼다.
   *
   * 분류별 폼은 `key={category}` 로만 다시 심기므로 날짜를 바꿔도 친 것이 안 사라진다.
   */
  const [dateKey, setDateKey] = useState(props.dateKey)
  /**
   * 사냥을 어느 폼으로 적나. 수정으로 열면 기록이 정하고 안 바뀐다. 모드를 바꾸면 앱이 센
   * 합계가 사람이 친 값으로 둔갑한다.
   */
  const [huntMode, setHuntMode] = useState<HuntInputMode>(huntModeOf(props.editing))
  /**
   * 사냥 폼의 칸 판 첫 줄. 계산기로 셀지 · 핸즈 시간으로 셀지 · 획득 메소를 직접 적을지 고른다. 다른 칸과 같은 줄 모양이라 칸 판 안에
   * 든다. 수정에서는 모드를 못 바꾸므로 줄째 안 선다.
   */
  const huntModeRow =
    category === 'hunting' && !editing ? (
      <FieldRow label="입력 방식" testID="income-sheet-hunt-mode">
        <Segment
          size="sm"
          options={HUNT_INPUT_MODES}
          selected={huntMode}
          labelOf={(mode) => HUNT_INPUT_MODE_LABELS[mode]}
          onSelect={setHuntMode}
        />
      </FieldRow>
    ) : null
  /**
   * 시트 바닥에 서는 저장 줄의 값. 폼이 마운트 뒤에 올린다.
   *
   * **처음부터 줄이 서 있어야 한다.** 폼이 올릴 때까지 비워 두면 시트가 열리는 도중에 바닥 줄이
   * 생기고, 그만큼 시트 키가 바뀌어 열리는 애니메이션 위에 크기 변화가 한 번 더 얹힌다. 그래서
   * 못 누르는 줄로 시작한다. 상자 크기는 손잡이가 붙기 전과 같다.
   */
  const [save, setSave] = useState<SaveSlot>({
    editing,
    canSave: false,
    saving: false,
    onSave: () => {},
    onDelete: props.onDelete === undefined ? undefined : () => {},
  })

  useTutorialPage('hunt-income', { visible: !inDemo && category === 'hunting' && !editing, ready: huntMode === 'calculator', layout: tutorialLayout })

  const formProps: IncomeFormProps = {
    setSave,
    dateKey,
    characters: props.characters,
    accounts: category !== null && ACCOUNT_INCOME_CATEGORY_KEYS.includes(category) ? props.accounts : [],
    editing: props.editing,
    seed: props.seed?.record,
    onDelete: props.onDelete,
    onSave: props.onSave,
    onClose: props.onClose,
  }

  return (
    <BottomSheet
      testId="income-sheet"
      onClose={props.onClose}
      closeDisabled={save.saving}
      label="수입 기록"
      // 단계가 갈리면 시트 전체가 흐려졌다 돌아온다.
      stepKey={category ?? '분류'}
      header={
        category === null ? (
          <Text className="text-base font-bold text-text">수입 추가</Text>
        ) : (
        <View className="flex-row items-center justify-between gap-2">
          {/*
            제목이 곧 되돌아가는 누르개다. 분류를 바꾸는 일이 1차 시트로 돌아가는 일이므로
            그 길이 제목에 붙는다(지출 시트의 둘째 화면과 같은 모양).

            수정 모드에는 안 붙는다. 그 기록의 분류는 이미 정해졌고 바꾸면 다른 기록이 된다.
          */}
          {editing || props.startCategory !== undefined ? (
            <Text testID="income-sheet-title" numberOfLines={1} className="shrink text-base font-bold text-text">
              {incomeCategoryNameOf(category)}
            </Text>
          ) : (
            <Pressable
              role="button"
              aria-label="분류 다시 고르기"
              testID="income-sheet-back"
              onPress={() => setCategory(null)}
              hitSlop={8}
              className="-ml-1 shrink flex-row items-center gap-1"
            >
              <ChevronLeftIcon className="h-5 w-5 shrink-0 text-text" strokeWidth={2} aria-hidden />
              <Text testID="income-sheet-title" numberOfLines={1} className="shrink text-base font-bold text-text">
                {incomeCategoryNameOf(category)}
              </Text>
            </Pressable>
          )}
          <SheetDateField
            dateKey={dateKey}
            min={props.earliestDateKey}
            max={props.todayDateKey}
            onChange={setDateKey}
            testID="income-sheet-date"
          />
        </View>
        )
      }
      footer={category === null ? undefined : <SaveRow {...save} />}
    >
      {category === null ? (
        <CategoryPicker
          categories={incomePickerCategories()}
          knownKeys={INCOME_CATEGORY_KEYS}
          testIdPrefix="income-sheet"
          onSelect={setCategory}
        />
        ) : (
      // 아래 여백을 안 붙인다. 바닥의 숨돌림은 껍데기가 한 값으로 낸다.
      <View className="mx-4 gap-3">
        <IncomeForm
          key={`${category}:${huntMode}`}
          category={category}
          huntMode={huntMode}
          huntModeRow={huntModeRow}
          {...props}
          formProps={formProps}
        />
      </View>
      )}
    </BottomSheet>
  )
}

/** `입력 방식` 줄의 칸. 새로 적을 때는 앞의 간편 입력으로 시작한다 */
const HUNT_INPUT_MODES: readonly HuntInputMode[] = ['calculator', 'hands', 'manual']

const HUNT_INPUT_MODE_LABELS: Record<HuntInputMode, string> = { calculator: '간편 입력', hands: '핸즈', manual: '직접 입력' }

/**
 * 이 기록을 어느 폼으로 여나. 기록에 박힌 값이 정한다.
 *
 * `hunt` 가 `null` 인 행은 계산기 도입 전에 적힌 것이라 수동으로 연다. 조각이 없어 합계가 곧
 * 획득 메소라 되짚을 수 있다. 새로 적을 때는 계산기로 시작한다.
 */
function huntModeOf(editing: IncomeRecord | undefined): HuntInputMode {
  if (editing === undefined) return 'calculator'
  return editing.hunt?.mode ?? 'manual'
}

/** 분류 하나에 폼 하나. 고르는 자리는 여기 하나뿐이다. 사냥만 그 아래로 한 번 더 갈린다. */
function IncomeForm(
  props: IncomeSheetProps & {
    category: IncomeCategoryKey
    huntMode: HuntInputMode
    /** 사냥 폼이 칸 판 맨 위에 세우는 `입력 방식` 줄. 수정에서는 `null` 이다 */
    huntModeRow: React.ReactNode
    formProps: IncomeFormProps
  },
): React.JSX.Element {
  if (props.category === 'sol_erda_fragment' || props.category === 'hunt_loot_sale') {
    return (
      <HuntLootSaleForm
        {...props.formProps}
        category={props.category}
        loadFragmentStorage={props.loadFragmentStorage}
        loadHuntCoreStorage={props.loadHuntCoreStorage}
        startLootKind={props.startLootKind}
        standIn={props.standIn}
        onSaveMany={props.onSaveMany}
      />
    )
  }
  if (props.category === 'item_sale') return <ItemSaleForm {...props.formProps} />
  if (props.category === 'etc') {
    return <EtcForm {...props.formProps} lastPointRate={props.lastPointRate} />
  }
  const loaders = { loadHuntFragmentFloor: props.loadHuntFragmentFloor, loadHuntCoreFloors: props.loadHuntCoreFloors }
  if (props.huntMode === 'manual') return <HuntManualForm {...props.formProps} {...loaders} top={props.huntModeRow} />
  if (props.huntMode === 'hands') {
    return (
      <HuntHandsForm
        {...props.formProps}
        {...loaders}
        loadMesoRate={props.loadMesoRate}
        typedMesoRates={props.typedMesoRates}
        top={props.huntModeRow}
      />
    )
  }
  return (
    <HuntCalculatorForm
      {...props.formProps}
      {...loaders}
      loadMesoRate={props.loadMesoRate}
      typedMesoRates={props.typedMesoRates}
      lastHunts={props.lastHunts}
      top={props.huntModeRow}
    />
  )
}
