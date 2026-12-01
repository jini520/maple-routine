'use client'

import type { SheetAccount } from '@maple-routine/core/features/cashbook/account-names'
import type { LoadHuntFragmentFloor } from '@maple-routine/core/features/cashbook/hunt-fragments'
import type { LoadFragmentStorage } from '@maple-routine/core/features/cashbook/hunt-loot-sale-form'
import type { MesoRateLoad } from '@maple-routine/core/features/cashbook/meso-rate'
import type { IncomeDraft } from '@maple-routine/core/features/cashbook/records'
import {
  ACCOUNT_INCOME_CATEGORY_KEYS,
  incomeCategoryNameOf,
  incomePickerCategories,
  spendCategories,
  type IncomeCategoryKey,
  type SpendCategoryKey,
} from '@maple-routine/core/lib/cashbook/categories'
import type { IncomeRecord } from '@maple-routine/core/storage/income'
import type { LastHunts } from '@maple-routine/core/storage/last-hunts'
import { ChevronLeft } from 'lucide-react'
import { useId, useRef, useState } from 'react'

import { IconButton } from '../atoms/IconButton'
import { DateSelect } from '../molecules/DateSelect'
import { CalendarPopover } from './CalendarPopover'
import { CashbookCategoryPicker } from './CashbookCategoryPicker'
import type { CashbookCharacter } from './CashbookFields'
import { EtcIncomeForm } from './EtcIncomeForm'
import { HuntIncomeForm } from './HuntIncomeForm'
import { HuntLootSaleForm } from './HuntLootSaleForm'
import { ItemSaleForm } from './ItemSaleForm'
import { ModalFrame } from './ModalFrame'

/**
 * 웹이 폼을 여는 수입 분류. 나머지는 분류 고르기에서 흐리게 잠긴다. 솔 에르다 조각은 분류 고르기에 없고 옛 조각 정산 기록을 고칠 때만 열린다.
 * 사냥 전리품 판매의 조각 칸이 그 자리를 이었다.
 */
export const WEB_INCOME_KEYS = ['hunting', 'hunt_loot_sale', 'sol_erda_fragment', 'item_sale', 'etc'] as const satisfies readonly IncomeCategoryKey[]
type WebIncomeKey = (typeof WEB_INCOME_KEYS)[number]
/** 웹이 폼을 여는 지출 분류 */
const WEB_SPEND_KEYS: readonly SpendCategoryKey[] = []

/** 고쳐 열 수 있는 수입 기록인지. 웹에 폼이 있는 분류만이다 */
export function isWebIncomeKey(category: string): category is WebIncomeKey {
  return WEB_INCOME_KEYS.some((key) => key === category)
}

/**
 * 가계부의 기록 추가 · 고치기 창. 앱의 수입 · 지출 시트 자리다. 480 창 하나에서 분류를 고르면 같은 창 안에서 그 분류의 폼으로 바뀌고,
 * 단계가 바뀌어도 창의 크기와 자리는 그대로다. 높이를 정해 두고 칸이 넘치면 창 안에서 굴린다.
 *
 * 폼 단계의 머리는 `‹ 분류 이름` · 적는 날 · X 다. 앱처럼 분류 이름이 곧 분류 고르기로 돌아가는 길이고, 고치기에는 없다. 고치는 기록의
 * 분류는 정해져 있고 바꾸면 다른 기록이 된다.
 *
 * @example <CashbookModal kind="income" dateKey={selectedDateKey} todayDateKey={today} floorDateKey={floor} … onClose={close} />
 */
export function CashbookModal(props: {
  readonly kind: 'income' | 'spend'
  /** 고치는 수입 기록. 없으면 새 기록이다 */
  readonly editing?: IncomeRecord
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
  /** 캐릭터의 메소 획득량 조회 */
  readonly loadMesoRate: (ocid: string) => Promise<MesoRateLoad>
  /** 캐릭터의 조각 보관 개수 조회 */
  readonly loadFragmentStorage: LoadFragmentStorage
  /** 고쳐 연 사냥 기록의 조각 최소 개수 조회 */
  readonly loadHuntFragmentFloor: LoadHuntFragmentFloor
  readonly onSave: (draft: IncomeDraft) => void | Promise<void>
  /** 여러 줄을 한 번에. 사냥 전리품 판매가 아이템마다 · 캐릭터마다 한 줄씩 적는다 */
  readonly onSaveMany: (drafts: readonly IncomeDraft[]) => void | Promise<void>
  readonly onDelete?: () => void | Promise<void>
  readonly onClose: () => void
}) {
  const { editing, onClose } = props
  const titleId = useId()
  const [category, setCategory] = useState<WebIncomeKey | null>(editing !== undefined && isWebIncomeKey(editing.category) ? editing.category : null)
  const [dateKey, setDateKey] = useState(props.dateKey)
  const dateAnchor = useRef<HTMLButtonElement>(null)
  const [dateRect, setDateRect] = useState<DOMRect | null>(null)

  const income = props.kind === 'income'
  const head =
    category === null ? (
      <h2 id={titleId} className="min-w-0 flex-1 truncate text-lg font-bold text-text">
        {income ? '수입 추가' : '지출 추가'}
      </h2>
    ) : (
      <>
        <span className="flex min-w-0 items-center gap-1">
          {editing === undefined ? (
            <button type="button" aria-label="분류 다시 고르기" onClick={() => setCategory(null)} className="shrink-0 rounded-full text-text hover:text-text-muted">
              <ChevronLeft size={20} strokeWidth={2} aria-hidden="true" />
            </button>
          ) : null}
          <h2 id={titleId} className="truncate text-lg font-bold text-text">
            {incomeCategoryNameOf(category)}
          </h2>
        </span>
        <DateSelect
          ref={dateAnchor}
          dateKey={dateKey}
          label="적는 날"
          expanded={dateRect !== null}
          onClick={() => setDateRect(dateRect === null ? (dateAnchor.current?.getBoundingClientRect() ?? null) : null)}
        />
        <span className="flex-1" />
      </>
    )

  const formProps = {
    editing,
    dateKey,
    characters: props.characters,
    onSave: props.onSave,
    onDelete: props.onDelete,
    onClose,
  }

  return (
    <ModalFrame width={480} labelledBy={titleId} onClose={onClose} className="h-[680px] overflow-hidden rounded-[28px]">
      <div className="flex shrink-0 items-center gap-2.5 px-[22px] pt-[22px] pb-[19px]">
        {head}
        <IconButton label="닫기" icon="x" onClick={onClose} />
      </div>
      {category === null ? (
        <div className="min-h-0 flex-1 overflow-y-auto px-[22px] pb-[22px]">
          {income ? (
            <CashbookCategoryPicker categories={incomePickerCategories()} openKeys={WEB_INCOME_KEYS} onSelect={setCategory} />
          ) : (
            // 지출 폼은 아직 웹에 없다. 분류는 보이되 흐리게 잠근다.
            <CashbookCategoryPicker categories={spendCategories()} openKeys={WEB_SPEND_KEYS} onSelect={() => {}} />
          )}
        </div>
      ) : category === 'hunting' ? (
        <HuntIncomeForm
          key={category}
          {...formProps}
          lastHunts={props.lastHunts}
          loadMesoRate={props.loadMesoRate}
          loadHuntFragmentFloor={props.loadHuntFragmentFloor}
        />
      ) : category === 'hunt_loot_sale' || category === 'sol_erda_fragment' ? (
        <HuntLootSaleForm
          key={category}
          {...formProps}
          category={category}
          loadFragmentStorage={props.loadFragmentStorage}
          onSaveMany={props.onSaveMany}
        />
      ) : category === 'etc' ? (
        <EtcIncomeForm
          key={category}
          {...formProps}
          // 메이플 ID 에 붙일 수 있는 분류만 ID 보기가 선다.
          accounts={ACCOUNT_INCOME_CATEGORY_KEYS.includes(category) ? props.accounts : []}
          lastPointRate={props.lastPointRate}
        />
      ) : (
        <ItemSaleForm key={category} {...formProps} />
      )}
      {dateRect === null ? null : (
        <CalendarPopover
          anchor={dateAnchor}
          anchorRect={dateRect}
          selected={dateKey}
          min={props.floorDateKey}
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
