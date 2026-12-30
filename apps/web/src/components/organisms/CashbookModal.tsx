'use client'

import type { SheetAccount } from '@maple-routine/core/features/cashbook/account-names'
import type { LoadWeekCrystal } from '@maple-routine/core/features/cashbook/boss-income-transfer-form'
import type { HuntFloorLoaders } from '@maple-routine/core/features/cashbook/hunt-fragments'
import type { HeldLootLoaders } from '@maple-routine/core/features/cashbook/hunt-loot-sale-form'
import type { MesoRateLoad } from '@maple-routine/core/features/cashbook/meso-rate'
import type { IncomeDraft, IncomeSheetState, SpendDraft, SpendSheetState } from '@maple-routine/core/features/cashbook/records'
import { spendFormCategoryOf } from '@maple-routine/core/features/cashbook/spend-form-category'
import { symbolEarliestDateKey } from '@maple-routine/core/features/cashbook/symbol-spend-form'
import { useTutorialPage } from '@maple-routine/core/features/tutorial/use-tutorial-page'
import {
  ACCOUNT_INCOME_CATEGORY_KEYS,
  ACCOUNT_SPEND_CATEGORY_KEYS,
  incomeCategoryNameOf,
  incomePickerCategories,
  spendCategories,
  spendCategoryNameOf,
  type IncomeCategoryKey,
  type SpendCategoryKey,
} from '@maple-routine/core/lib/cashbook/categories'
import type { HexaStorages } from '@maple-routine/core/lib/cashbook/hexa-matrix'
import type { HexaStorageChecks } from '@maple-routine/core/storage/hexa-storage-checks'
import type { IncomeRecord } from '@maple-routine/core/storage/income'
import type { LastBossIncomeTransfers } from '@maple-routine/core/storage/last-boss-income-transfers'
import type { LastEpicDungeonRewards } from '@maple-routine/core/storage/last-epic-dungeon-rewards'
import type { LastHunts } from '@maple-routine/core/storage/last-hunts'
import type { TypedMesoRates } from '@maple-routine/core/storage/typed-meso-rates'
import type { SpendRecord } from '@maple-routine/core/storage/spend'
import { useId, useRef, useState, type ReactNode } from 'react'

import { useFrame } from '../../frame/use-frame'
import { useInDemo } from '../../lib/demo-stage'
import { IconButton } from '../atoms/IconButton'
import { ModalBackButton } from '../atoms/ModalBackButton'
import { DatedModalHead } from '../molecules/DatedModalHead'
import { DateSelect } from '../molecules/DateSelect'
import { BossIncomeTransferForm } from './BossIncomeTransferForm'
import { CalendarPopover } from './CalendarPopover'
import { CashbookCategoryPicker } from './CashbookCategoryPicker'
import type { CashbookCharacter } from './CashbookFields'
import { CATALOG_SPEND_KEYS, CatalogSpendForm, type CatalogSpendKey } from './CatalogSpendForm'
import { EtcIncomeForm, EtcSpendForm } from './EtcForms'
import { HexaMatrixForm } from './HexaMatrixForm'
import { HuntIncomeForm } from './HuntIncomeForm'
import { HuntLootSaleForm } from './HuntLootSaleForm'
import { ItemBuyForm } from './ItemBuyForm'
import { ItemSaleForm } from './ItemSaleForm'
import { MesoMarketExchangeForm } from './MesoMarketExchangeForm'
import { ModalFrame } from './ModalFrame'
import { SymbolForm } from './SymbolForm'

/**
 * 웹이 폼을 여는 수입 분류. 분류 고르기의 분류 모두다. 서버 표에 분류가 늘면 웹에 폼이 생길 때까지 흐리게 잠긴다. 솔 에르다 조각은 분류
 * 고르기에 없고 옛 조각 정산 기록을 고칠 때만 열린다. 사냥 전리품 판매의 조각 칸이 그 자리를 이었다.
 */
export const WEB_INCOME_KEYS = ['hunting', 'hunt_loot_sale', 'sol_erda_fragment', 'item_sale', 'etc'] as const satisfies readonly IncomeCategoryKey[]
type WebIncomeKey = (typeof WEB_INCOME_KEYS)[number]
/** 웹이 폼을 여는 지출 분류. 분류 고르기의 분류 모두다. 서버 표에 분류가 늘면 웹에 폼이 생길 때까지 흐리게 잠긴다 */
export const WEB_SPEND_KEYS = [
  ...CATALOG_SPEND_KEYS,
  'symbol',
  'hexa_matrix',
  'item_purchase',
  'etc',
  'boss_income_transfer',
  'meso_market_exchange',
] as const satisfies readonly SpendCategoryKey[]
type WebSpendKey = (typeof WEB_SPEND_KEYS)[number]

/** 고쳐 열 수 있는 수입 기록인지. 웹에 폼이 있는 분류만이다 */
export function isWebIncomeKey(category: string): category is WebIncomeKey {
  return WEB_INCOME_KEYS.some((key) => key === category)
}

/** 고쳐 열 수 있는 지출 기록인지. 그 기록을 여는 폼(`spendFormCategoryOf`)이 웹에 있어야 한다 */
export function isWebSpendRecord(record: SpendRecord): boolean {
  return isWebSpendKey(spendFormCategoryOf(record))
}

function isWebSpendKey(category: string): category is WebSpendKey {
  return WEB_SPEND_KEYS.some((key) => key === category)
}

function isCatalogSpendKey(category: string): category is CatalogSpendKey {
  return CATALOG_SPEND_KEYS.some((key) => key === category)
}

/** 창이 고치는 기록. 수입으로 저장된 메소마켓 환전은 그 기록을 적은 지출 폼이 열도록 지출 모양으로 받는다 */
export type CashbookEditing = { readonly kind: 'income'; readonly record: IncomeRecord } | { readonly kind: 'spend'; readonly record: SpendRecord }

/** 고쳐 열 때 곧바로 서는 폼. 웹에 폼이 없으면 분류 고르기다 */
function editingCategoryOf(editing: CashbookEditing | undefined): WebIncomeKey | WebSpendKey | null {
  if (editing === undefined) return null
  if (editing.kind === 'income') return isWebIncomeKey(editing.record.category) ? editing.record.category : null
  const category = spendFormCategoryOf(editing.record)
  return isWebSpendKey(category) ? category : null
}

/**
 * 가계부의 기록 추가 · 고치기 창. 앱의 수입 · 지출 시트 자리다. 480 창 하나에서 분류를 고르면 같은 창 안에서 그 분류의 폼으로 바뀌고,
 * 단계가 바뀌어도 창의 크기와 자리는 그대로다. 높이를 정해 두고 칸이 넘치면 창 안에서 굴린다.
 *
 * 폼 단계의 머리는 `‹ 분류 이름` · 적는 날 · X 다. 앱처럼 분류 이름이 곧 분류 고르기로 돌아가는 길이고, 고치기에는 없다. 고치는 기록의
 * 분류는 정해져 있고 바꾸면 다른 기록이 된다. 항목을 고르는 지출(컨텐츠 · 이벤트·BM · 버프 · 주문서)은 항목을 고르면 머리가 그 항목의
 * 이름이 되고 `‹` 가 항목 격자로 한 걸음 돌아간다.
 *
 * @example <CashbookModal kind="income" dateKey={selectedDateKey} todayDateKey={today} floorDateKey={floor} … onClose={close} />
 */
export function CashbookModal(props: HeldLootLoaders & HuntFloorLoaders & {
  /** 새 기록이 수입인지 지출인지. 고치기는 고치는 기록의 쪽과 같다 */
  readonly kind: 'income' | 'spend'
  /** 고치는 기록. 없으면 새 기록이다 */
  readonly editing?: CashbookEditing
  /** 새 기록을 열어 둘 분류와 폼에 미리 적어 둘 값. 튜토리얼의 데모 화면이 준다 */
  readonly seed?: { readonly category: WebIncomeKey; readonly record: IncomeRecord }
  /** 창을 연 날. 머리에서 바꾼다 */
  readonly dateKey: string
  readonly todayDateKey: string
  /** 고를 수 있는 가장 이른 날 */
  readonly floorDateKey: string
  readonly characters: readonly CashbookCharacter[]
  readonly accounts: readonly SheetAccount[]
  readonly lastPointRate: number | null
  /** 캐릭터별 마지막 사냥. 사냥 계산기가 캐릭터를 고르면 그 몫이 선다 */
  readonly lastHunts: LastHunts
  /** 캐릭터별 친 메소 획득량. 사냥 계산기 · 핸즈가 캐릭터를 고르면 넥슨 값과 견준다 */
  readonly typedMesoRates: TypedMesoRates
  /** 캐릭터의 메소 획득량 조회 */
  readonly loadMesoRate: (ocid: string) => Promise<MesoRateLoad>
  /** 보내는 캐릭터마다 마지막 주간 보스 수입 이전 */
  readonly lastBossIncomeTransfers: LastBossIncomeTransfers
  /** 던전마다 마지막 에픽던전 리워드. 새 컨텐츠 지출이 던전을 고르면 그 주인과 단계로 연다 */
  readonly lastEpicDungeonRewards: LastEpicDungeonRewards
  /** 아이템 구매를 인벤토리에 보관할 주인 찾기 */
  readonly loadStoreOwnerOf?: () => Promise<(ocid: string) => { accountId: string; worldKey: string } | null>
  /** 한 캐릭터의 그 주 결정석 몫 조회. 주간 보스 수입 이전의 체크가 쓴다 */
  readonly loadWeekCrystalMeso?: LoadWeekCrystal
  /** 캐릭터의 기억한 심볼 · 헥사 코어 레벨 조회. 심볼 강화 · 헥사 스킬의 강화 전이 그 레벨로 선다 */
  readonly loadRememberedLevels: (ocid: string, kind: 'symbol' | 'hexa') => Promise<Readonly<Record<string, number>>>
  /** 캐릭터의 솔 에르다 조각 보관 조회. 헥사 매트릭스가 보관에서 가져올 몫을 센다 */
  readonly loadHexaStorages: (ocid: string, dateKey: string, excludeRecordId: string | undefined) => Promise<HexaStorages | null>
  /** 새 헥사 폼의 두 체크. 직전에 새 헥사 기록을 저장한 때의 상태다 */
  readonly hexaStorageChecks: HexaStorageChecks
  /** 수입 저장. 사냥 계산기 · 핸즈는 친 메소 획득량에 할 일을 `sheet` 로 넘긴다 */
  readonly onSave: (draft: IncomeDraft, sheet?: IncomeSheetState) => void | Promise<void>
  /** 여러 줄을 한 번에. 사냥 전리품 판매가 아이템마다 · 캐릭터마다 한 줄씩 적는다 */
  readonly onSaveMany: (drafts: readonly IncomeDraft[]) => void | Promise<void>
  /** 지출 저장. `sheet` 는 기록에 저장하지 않고 기억에만 적는 창의 상태다 */
  readonly onSaveSpend: (draft: SpendDraft, sheet?: SpendSheetState) => void | Promise<void>
  readonly onDelete?: () => void | Promise<void>
  readonly onClose: () => void
}) {
  const { editing, seed, onClose } = props
  const titleId = useId()
  const layout = useFrame() === 'phone' ? 'narrow' : 'wide'
  const inDemo = useInDemo()
  const [category, setCategory] = useState<WebIncomeKey | WebSpendKey | null>(() => editingCategoryOf(editing) ?? seed?.category ?? null)
  const [dateKey, setDateKey] = useState(props.dateKey)
  const dateAnchor = useRef<HTMLButtonElement>(null)
  const [dateRect, setDateRect] = useState<DOMRect | null>(null)
  /** 폼의 저장 · 삭제가 서버 답을 기다리는 중인가. 그동안 창을 닫거나 다른 폼으로 옮기지 않는다. 옮기면 실패했을 때 친 값이 사라진다 */
  const [waiting, setWaiting] = useState(false)
  /** 폼에 넘기는 저장 · 삭제를 감싸, 기다리는 동안을 창이 알게 하는 함수 */
  function awaited<Args extends unknown[]>(run: (...args: Args) => void | Promise<void>): (...args: Args) => Promise<void> {
    return async (...args) => {
      setWaiting(true)
      try {
        await run(...args)
      } finally {
        setWaiting(false)
      }
    }
  }
  const close = () => {
    if (!waiting) onClose()
  }

  const income = props.kind === 'income'
  useTutorialPage('hunt-income', { visible: !inDemo && income && category === 'hunting' && editing === undefined, ready: true, layout })
  /**
   * 폼 단계의 머리. `back` 이 없으면 `‹` 가 분류 고르기로 돌아간다. 항목을 고르는 폼은 항목을 고른 뒤 이름과 격자로 돌아가는 길을 준다.
   * 고치기에는 `‹` 가 없다.
   */
  function formHead(title: string, back: (() => void) | null): ReactNode {
    return (
      <DatedModalHead
        titleId={titleId}
        title={title}
        back={
          editing === undefined ? (
            <ModalBackButton
              label={back === null ? '분류 다시 고르기' : '항목 다시 고르기'}
              onClick={() => {
                if (waiting) return
                if (back === null) setCategory(null)
                else back()
              }}
            />
          ) : null
        }
        date={
          <DateSelect
            ref={dateAnchor}
            dateKey={dateKey}
            label="적는 날"
            expanded={dateRect !== null}
            onClick={() => setDateRect(dateRect === null ? (dateAnchor.current?.getBoundingClientRect() ?? null) : null)}
          />
        }
        onClose={close}
      />
    )
  }

  // 폼은 저장이 끝나면 `onClose` 를 스스로 부른다. 그 닫기는 막지 않는다.
  const shared = { dateKey, characters: props.characters, onDelete: props.onDelete === undefined ? undefined : awaited(props.onDelete), onClose }
  const incomeProps = { ...shared, editing: editing?.kind === 'income' ? editing.record : undefined, seed: seed?.record, onSave: awaited(props.onSave) }
  const spendProps = { ...shared, editing: editing?.kind === 'spend' ? editing.record : undefined, onSave: awaited(props.onSaveSpend) }
  const modal = { ...props, onSave: incomeProps.onSave, onSaveMany: awaited(props.onSaveMany) }

  return (
    <ModalFrame width={480} labelledBy={titleId} onClose={close} className="h-[716px] overflow-hidden rounded-[28px]" holdsTutorial={false}>
      {category === null ? (
        <>
          <div className="flex shrink-0 items-center gap-2.5 px-[22px] pt-[22px] pb-[19px]">
            <h2 id={titleId} className="min-w-0 flex-1 truncate text-lg font-bold text-text">
              {income ? '수입 추가' : '지출 추가'}
            </h2>
            <IconButton label="닫기" icon="x" onClick={close} />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-[22px] pb-[22px]">
            {income ? (
              <CashbookCategoryPicker categories={incomePickerCategories()} openKeys={WEB_INCOME_KEYS} onSelect={setCategory} />
            ) : (
              <CashbookCategoryPicker categories={spendCategories()} openKeys={WEB_SPEND_KEYS} onSelect={setCategory} />
            )}
          </div>
        </>
      ) : income && isWebIncomeKey(category) ? (
        <>
          {formHead(incomeCategoryNameOf(category), null)}
          <IncomeForm key={category} category={category} formProps={incomeProps} modal={modal} locked={waiting} />
        </>
      ) : isCatalogSpendKey(category) ? (
        // 머리의 이름과 `‹` 가 고른 항목을 따라 바뀌어 머리를 폼이 세운다.
        <CatalogSpendForm
          key={category}
          {...spendProps}
          category={category}
          head={formHead}
          accounts={ACCOUNT_SPEND_CATEGORY_KEYS.includes(category) ? props.accounts : []}
          lastPointRate={props.lastPointRate}
          lastEpicDungeonRewards={props.lastEpicDungeonRewards}
        />
      ) : isWebSpendKey(category) ? (
        <>
          {formHead(spendCategoryNameOf(category), null)}
          <SpendForm key={category} category={category} formProps={spendProps} modal={modal} />
        </>
      ) : null}
      {dateRect === null ? null : (
        <CalendarPopover
          anchor={dateAnchor}
          anchorRect={dateRect}
          selected={dateKey}
          // 심볼 강화는 비용 표가 서는 첫날 전으로 못 간다. 그 전에는 단계 비용이 없다.
          min={category === 'symbol' ? symbolEarliestDateKey(props.floorDateKey) : props.floorDateKey}
          max={props.todayDateKey}
          onConfirm={(next) => {
            setDateKey(next)
            setDateRect(null)
          }}
          onClose={() => setDateRect(null)}
        />
      )}
    </ModalFrame>
  )
}

type ModalProps = Parameters<typeof CashbookModal>[0]

/** 수입 분류 하나에 폼 하나. 분류를 옮기면 부르는 쪽의 `key` 가 폼을 새로 심어 친 값이 사라진다 */
function IncomeForm({
  category,
  formProps,
  modal,
  locked,
}: {
  readonly category: WebIncomeKey
  readonly formProps: Parameters<typeof ItemSaleForm>[0] & { readonly seed?: IncomeRecord }
  readonly modal: ModalProps
  /** 저장을 기다리는 동안. 폼을 갈아 끼우는 `입력 방식` · `분류` 를 막는다 */
  readonly locked: boolean
}) {
  if (category === 'hunting') {
    return (
      <HuntIncomeForm
        {...formProps}
        lastHunts={modal.lastHunts}
        typedMesoRates={modal.typedMesoRates}
        loadMesoRate={modal.loadMesoRate}
        onSave={modal.onSave}
        loadHuntFragmentFloor={modal.loadHuntFragmentFloor}
        loadHuntCoreFloors={modal.loadHuntCoreFloors}
        locked={locked}
      />
    )
  }
  if (category === 'hunt_loot_sale' || category === 'sol_erda_fragment') {
    return (
      <HuntLootSaleForm
        {...formProps}
        category={category}
        loadFragmentStorage={modal.loadFragmentStorage}
        loadHuntCoreStorage={modal.loadHuntCoreStorage}
        onSaveMany={modal.onSaveMany}
        locked={locked}
      />
    )
  }
  if (category === 'etc') {
    // 메이플 ID 에 붙일 수 있는 분류만 ID 보기가 선다.
    return <EtcIncomeForm {...formProps} accounts={ACCOUNT_INCOME_CATEGORY_KEYS.includes(category) ? modal.accounts : []} lastPointRate={modal.lastPointRate} />
  }
  return <ItemSaleForm {...formProps} />
}

/** 지출 분류 하나에 폼 하나. 항목을 고르는 분류(`CatalogSpendForm`)는 빼고 */
function SpendForm({
  category,
  formProps,
  modal,
}: {
  /** 항목을 고르는 분류는 머리를 폼이 세워 여기를 거치지 않는다 */
  readonly category: Exclude<WebSpendKey, CatalogSpendKey>
  /** 저장이 `sheet` 까지 받는 모양이다. 수입 이전이 체크 상태를 기억으로 넘긴다 */
  readonly formProps: Omit<Parameters<typeof BossIncomeTransferForm>[0], 'lastBossIncomeTransfers' | 'loadWeekCrystalMeso'>
  readonly modal: ModalProps
}) {
  if (category === 'item_purchase') return <ItemBuyForm {...formProps} loadStoreOwnerOf={modal.loadStoreOwnerOf} />
  if (category === 'boss_income_transfer') {
    return <BossIncomeTransferForm {...formProps} lastBossIncomeTransfers={modal.lastBossIncomeTransfers} loadWeekCrystalMeso={modal.loadWeekCrystalMeso} />
  }
  if (category === 'meso_market_exchange') {
    return <MesoMarketExchangeForm {...formProps} accounts={modal.accounts} lastPointRate={modal.lastPointRate} />
  }
  if (category === 'symbol') return <SymbolForm {...formProps} loadRememberedLevels={modal.loadRememberedLevels} />
  if (category === 'hexa_matrix') {
    return (
      <HexaMatrixForm
        {...formProps}
        hexaStorageChecks={modal.hexaStorageChecks}
        loadRememberedLevels={modal.loadRememberedLevels}
        loadHexaStorages={modal.loadHexaStorages}
      />
    )
  }
  // 메이플 ID 에 붙일 수 있는 분류만 ID 보기가 선다.
  return <EtcSpendForm {...formProps} accounts={ACCOUNT_SPEND_CATEGORY_KEYS.includes(category) ? modal.accounts : []} lastPointRate={modal.lastPointRate} />
}
