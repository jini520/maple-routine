/**
 * Figma `Web/가계부` 페이지의 캔버스 화면. 섹션마다 캔버스 화면 하나다. 주간 · 월간 · 수입이나 지출이 없는 날 · 머리 버튼 메뉴는 페이지 한
 * 장이고, 내린 뒤 ＋ 와 기록 추가 · 고치기 창이 뜬 섹션은 화면 한 장(1440×1006)으로 자른 페이지 위에 그린다. 좁음 · 중간 폭은 끝에 페이지와
 * 줄이 접히는 창만 둔다. 그날 기록과 칸 금액은 데모 장부(`ledger.ts`)에서 낸다. 창의 분류 · 항목 · 캐릭터는 단추를 눌러 고르고(`Pressed`),
 * 금액 판 · 아이템 이름 목록은 칸에 초점 신호를 보내 연다. `가계부 · 부품` 섹션의 부품은 모두 페이지 섹션에 있어 옮기지 않는다
 */
import { CASHBOOK_FAILURES } from '@maple-routine/core/features/cashbook/copy'
import { historyFloorDateKey, startWeekFloorDateKey, startWeekFloorMonthKey, startWeekFloorWeekKey } from '@maple-routine/core/features/cashbook/range'
import { dayColumnsOf, dayRowFacts } from '@maple-routine/core/features/cashbook/day-rows'
import { mergeDayRows } from '@maple-routine/core/features/cashbook/merged-rows'
import {
  dayTotalsOf,
  exchangeSpendViewOf,
  type DayRecord,
  type EnhancedItem,
  type EnhancementDayRecord,
  type ManualDayRecord,
} from '@maple-routine/core/features/cashbook/records'
import { catalogMatches, inventoryCatalog } from '@maple-routine/core/features/inventory/catalog'
import { appImage, getAssetImage, mesoBoostIconOf } from '@maple-routine/core/lib/assets/asset-lookup'
import type { SpendCategoryKey } from '@maple-routine/core/lib/cashbook/categories'
import { availableFragmentsOn } from '@maple-routine/core/lib/cashbook/fragment-ledger'
import { huntLootOn } from '@maple-routine/core/lib/cashbook/hunt-loot'
import { huntCores } from '@maple-routine/core/lib/cashbook/hunting-grounds'
import { MESO_BOOSTS } from '@maple-routine/core/lib/cashbook/hunting-meso'
import { spendGroupsOf } from '@maple-routine/core/lib/cashbook/spend-catalog'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import type { ToastItem } from '@maple-routine/core/features/toast/store'
import { formatBossProfitPeriodLabel, isLatestPeriod } from '@maple-routine/core/lib/boss/boss-profit-period'
import {
  WEEKDAY_LABELS_RESET,
  buildCalendarMonth,
  buildResetWeek,
  formatDayLabel,
  monthIncomeMax,
  periodTotals,
  resetWeekStartOf,
  type CalendarAmounts,
  type CalendarWeek,
} from '@maple-routine/core/lib/calendar'
import { formatFetchedAt } from '@maple-routine/core/lib/data-freshness'
import type { ImageAssetRef } from '@maple-routine/core/types/image-asset'
import { ShoppingCart } from 'lucide-react'
import { useRef, type ReactNode } from 'react'

import { EMPTY_HINT } from '../../src/app/cashbook/cashbook-view'
import { ProfitIcon } from '../../src/components/atoms/icons'
import { FailedNotice } from '../../src/components/molecules/NoticeRow'
import { AddMenu, type AddMenuItem } from '../../src/components/organisms/AddMenu'
import { CalendarGrid } from '../../src/components/organisms/CalendarGrid'
import type { CashbookCharacter } from '../../src/components/organisms/CashbookFields'
import { CashbookModal, isWebIncomeKey, isWebSpendRecord, type CashbookEditing } from '../../src/components/organisms/CashbookModal'
import { EnhancementCorrectionModal } from '../../src/components/organisms/EnhancementCorrectionModal'
import { LedgerDayColumns } from '../../src/components/organisms/LedgerDayColumns'
import { PeriodSummary } from '../../src/components/organisms/PeriodSummary'
import { SpeedDial } from '../../src/components/organisms/SpeedDial'
import { ToastList } from '../../src/components/organisms/ToastStack'
import { CashbookBody } from '../../src/components/templates/CashbookBody'
import { useFrame } from '../../src/frame/use-frame'
import { imageSrc } from '../../src/lib/image-ref'
import type { WebTheme } from '../../src/theme/theme-boot'
import { DEMO_CHARACTERS, JINGYEOK_CANNON, KANG_EUNHO } from '../demo'
import { noop, pending, Pressed, SCENE_NOW, WebPage, windowScene } from './frame'
import { narrowScene, PAGE_WIDTH, VIEWPORT_HEIGHT, type Board, type CanvasPage, type Scene } from './layout'
import { CORE_HUNT, FRAGMENT_MOVES, HANDS_HUNT, HUNT, ITEM_SALE, LEDGER_DAYS, TODAY, TODAY_RECORDS } from './ledger'

const BOTH: readonly WebTheme[] = ['light', 'dark']

/** 제목 아래 받은 시각. 보는 기기의 시간대와 상관없이 Figma 의 `12:34:56 기준` 이 서게 시간대 없이 적는다 */
const FETCHED_AT = '2026-11-26T12:34:56'
const NOW = new Date(SCENE_NOW)
/** 이번 달. 월간이 보는 달이자 열지도 기준의 달이다 */
const MONTH = '2026-11'

/** 기록 추가 메뉴. 배선의 두 항목 그대로다 */
const RECORD_ITEMS: readonly AddMenuItem<'income' | 'spend'>[] = [
  { key: 'income', label: '수입', description: '사냥 · 아이템 판매 등을 기록', icon: ProfitIcon },
  { key: 'spend', label: '지출', description: '컨텐츠 · 아이템 구매 등을 기록', icon: ShoppingCart },
]

/** 칸 금액. 11월 칸은 장부의 기록에서 낸다 */
const AMOUNTS: CalendarAmounts = Object.fromEntries(
  Object.entries(LEDGER_DAYS)
    .filter(([dateKey]) => dateKey.startsWith(`${MONTH}-`))
    .map(([dateKey, records]) => [dateKey, dayTotalsOf(records)]),
)

/** 페이지 한 장이 그리는 것. 보기와 그날 기록이고, 칸 금액의 오늘 칸은 그날 기록의 합이다 */
interface CashbookView {
  readonly weekly: boolean
  readonly records: readonly DayRecord[]
  /** 펼친 줄의 신원(`dayRowFacts(row).key`). 없으면 모두 접힌다 */
  readonly expandedKey?: string
  /** 고른 날. 없으면 오늘이다 */
  readonly selectedDateKey?: string
  /** 칸 금액. 없으면 장부의 금액이다 */
  readonly amounts?: CalendarAmounts
  /** 기록 시작일. 배선은 기록 시작일 스토어에서 읽는다. 없으면 18개월 하한까지 보인다 */
  readonly startDateKey?: string
  /** 보는 달의 기록을 받지 못했다. 합계 · 달력 · 고른 날 대신 실패를 보이고 `기록 추가` 가 없다 */
  readonly failed?: boolean
}

export const WEEKLY: CashbookView = { weekly: true, records: TODAY_RECORDS }
const MONTHLY: CashbookView = { weekly: false, records: TODAY_RECORDS }

/** 보스가 가장 많은 결정석 줄을 편 주간 페이지 */
const CRYSTAL_VIEW: CashbookView = {
  ...WEEKLY,
  expandedKey: TODAY_RECORDS.filter((record) => record.kind === 'bossCrystal')
    .sort((a, b) => b.bosses.length - a.bosses.length)
    .map((record) => dayRowFacts(record).key)[0],
}

/** 고치는 창이 여는 기록. 배선(`cashbook-host.tsx`)과 같은 규칙이다 */
function editingOf(entry: ManualDayRecord): CashbookEditing {
  if (entry.kind === 'spend') return { kind: 'spend', record: entry.record }
  if (entry.record.exchange !== undefined) return { kind: 'spend', record: exchangeSpendViewOf(entry.record) }
  return { kind: 'income', record: entry.record }
}

/** 고치는 창을 열 수 있는 손입력 기록. 배선과 같은 규칙이다 */
function canOpenOnWeb(entry: ManualDayRecord): boolean {
  const editing = editingOf(entry)
  return editing.kind === 'income' ? isWebIncomeKey(editing.record.category) : isWebSpendRecord(editing.record)
}

/**
 * 가계부 페이지 한 장. 1024 미만은 오른쪽 아래 ＋ 가 늘 선다. 넓은 폭은 `speedDial` 이면 ＋ 를 함께 그리고 가방이 그 위로 비킨다. 그 ＋ 는 머리
 * 줄의 `기록 추가` 가 칸 밖으로 밀려야 선다
 */
export function CashbookPage({
  theme,
  view,
  speedDial = false,
  bagOpen = false,
  children,
}: {
  readonly theme: WebTheme
  readonly view: CashbookView
  readonly speedDial?: boolean
  readonly bagOpen?: boolean
  readonly children?: ReactNode
}): React.JSX.Element {
  const faq = useFaqSheet('cashbook')
  const addRef = useRef<HTMLSpanElement>(null)
  const wide = useFrame() === 'wide'
  const selected = view.selectedDateKey ?? TODAY
  const weekStart = resetWeekStartOf(selected)
  // 배선의 `useCashbookPeriod` 처럼 시작 주 목요일 앞의 칸을 앞뒤 달 칸처럼 접고, 이전 화살표를 그 주 · 달에서 멈춘다.
  const startDateKey = view.startDateKey ?? null
  const earliestDateKey = startDateKey === null ? null : startWeekFloorDateKey(TODAY, startDateKey)
  const cut = (list: readonly CalendarWeek[]): CalendarWeek[] =>
    list.map((week) => week.map((day) => (earliestDateKey !== null && day.dateKey < earliestDateKey ? { ...day, inPeriod: false } : day)))
  const weeks = cut(view.weekly ? [buildResetWeek(weekStart)] : buildCalendarMonth(MONTH))
  const label = view.weekly ? formatBossProfitPeriodLabel('weekly', weekStart, NOW) : formatBossProfitPeriodLabel('monthly', MONTH, NOW)
  const latest = isLatestPeriod(view.weekly ? 'weekly' : 'monthly', view.weekly ? weekStart : MONTH, NOW)
  const earliest = view.weekly
    ? weekStart <= startWeekFloorWeekKey(MONTH, startDateKey)
    : MONTH <= startWeekFloorMonthKey(MONTH, startDateKey)
  const amounts: CalendarAmounts = view.amounts ?? { ...AMOUNTS, [TODAY]: dayTotalsOf(view.records) }
  const sums = periodTotals(weeks, amounts)
  return (
    <WebPage pathname="/cashbook" theme={theme} bagRaised={speedDial} bagOpen={bagOpen}>
      <CashbookBody
        faq={faq}
        caption={formatFetchedAt(FETCHED_AT)}
        actions={
          !wide || view.failed === true ? undefined : (
            <span ref={addRef} className="flex">
              <AddMenu label="기록 추가" triggerLabel="기록 추가" items={RECORD_ITEMS} onSelect={noop} />
            </span>
          )
        }
        failed={view.failed === true ? <FailedNotice title="이 기간을 불러오지 못했습니다" onRetry={noop} /> : undefined}
        head={{
          view: view.weekly ? 'weekly' : 'monthly',
          onSelectView: noop,
          period: {
            primary: label.primary,
            secondary: label.secondary,
            year: null,
            prev: { label: view.weekly ? '이전 주' : '이전 달', disabled: earliest, onClick: noop },
            next: { label: view.weekly ? '다음 주' : '다음 달', disabled: latest, onClick: noop },
            jumpForward: { label: view.weekly ? '이번 주로 이동' : '이번 달로 이동', disabled: latest, onClick: noop },
          },
        }}
        summary={<PeriodSummary incomeMeso={sums.incomeMeso} expenseMeso={sums.expenseMeso} />}
        calendar={
          <CalendarGrid
            weeks={weeks}
            selectedDateKey={selected}
            todayDateKey={TODAY}
            amounts={amounts}
            weekdayLabels={view.weekly ? WEEKDAY_LABELS_RESET : undefined}
            incomeMax={monthIncomeMax(cut(buildCalendarMonth(MONTH)), amounts)}
            earliestDateKey={earliestDateKey}
            onSelectDate={noop}
          />
        }
        day={
          <LedgerDayColumns
            label={formatDayLabel(selected)}
            columns={dayColumnsOf(view.records)}
            rows={mergeDayRows(view.records)}
            totals={dayTotalsOf(view.records)}
            expandedKey={view.expandedKey ?? null}
            emptyHint={wide ? EMPTY_HINT.wide : EMPTY_HINT.narrow}
            onToggle={noop}
            onOpenRecord={noop}
            canOpenRecord={canOpenOnWeb}
            onOpenEnhancedItem={noop}
          />
        }
      />
      {wide && speedDial ? <SpeedDial label="기록 추가" items={RECORD_ITEMS} watch={addRef} onSelect={noop} /> : null}
      {wide || view.failed === true ? null : <SpeedDial label="기록 추가" items={RECORD_ITEMS} onSelect={noop} />}
      {children}
    </WebPage>
  )
}

function pageScene(name: string, height: number, view: CashbookView, names?: readonly string[]): Scene {
  return {
    name,
    width: PAGE_WIDTH,
    height,
    render: (theme) => (
      <Pressed names={names}>
        <CashbookPage theme={theme} view={view} />
      </Pressed>
    ),
  }
}

/** 창이 고르는 캐릭터. 데모 캐릭터 전부다 */
export const CHARACTERS: readonly CashbookCharacter[] = DEMO_CHARACTERS.map(({ ocid, name, worldKey, level, jobClass }) => ({ ocid, name, worldKey, level, jobClass }))

/** 그 캐릭터가 그날 쓸 수 있는 조각. 데모 장부의 조각 줄에서 센다 */
export async function loadFragmentStorage(ocid: string, dateKey: string): Promise<number | null> {
  return availableFragmentsOn(
    FRAGMENT_MOVES.filter((move) => move.ocid === ocid),
    dateKey,
  )
}

/** 그 캐릭터가 보관한 코어. 코어가 나오는 지역에 들어가는 300 레벨 캐릭터 하나만 보유한다 */
export async function loadHuntCoreStorage(ocid: string): Promise<Record<string, number>> {
  return ocid === JINGYEOK_CANNON.ocid ? Object.fromEntries(huntCores().map((core) => [core.itemId, 42])) : {}
}

/**
 * 기록 추가 · 고치기 창. 배선이 저장소에서 읽어 넘기는 값은 처음 쓰는 사람의 빈 값이다. 메포 시세 · 마지막 사냥 · 수입 이전 · 에픽던전
 * 리워드 · 기억한 레벨이 없다
 */
function RecordModal({
  kind,
  editing,
  waiting = false,
}: {
  readonly kind: 'income' | 'spend'
  readonly editing?: CashbookEditing
  /** 저장 · 삭제가 끝나지 않는 창. 누른 단추가 서버 답을 기다리는 그림으로 남는다 */
  readonly waiting?: boolean
}): React.JSX.Element {
  const save = waiting ? pending : noop
  return (
    <CashbookModal
      kind={editing?.kind ?? kind}
      editing={editing}
      dateKey={TODAY}
      todayDateKey={TODAY}
      floorDateKey={historyFloorDateKey(TODAY)}
      characters={CHARACTERS}
      accounts={[]}
      lastPointRate={null}
      lastHunts={{}}
      typedMesoRates={{}}
      lastBossIncomeTransfers={{}}
      lastEpicDungeonRewards={{}}
      loadMesoRate={async () => ({ kind: 'fallback', percent: null })}
      loadFragmentStorage={loadFragmentStorage}
      loadHuntCoreStorage={loadHuntCoreStorage}
      loadHuntFragmentFloor={async () => 0}
      loadHuntCoreFloors={async () => ({})}
      loadStoreOwnerOf={async () => () => null}
      loadWeekCrystalMeso={async () => 0}
      loadRememberedLevels={async () => ({})}
      loadHexaStorages={async () => null}
      hexaStorageChecks={{ useStorage: false, storageAsSpend: false }}
      onSave={save}
      onSaveMany={save}
      onSaveSpend={save}
      onDelete={editing === undefined ? undefined : save}
      onClose={noop}
    />
  )
}

/** 찾은 그림의 주소. 못 찾은 그림은 뺀다 */
function sources(images: readonly (ImageAssetRef | null)[]): readonly string[] {
  return images.flatMap((image) => (image === null ? [] : [imageSrc(image)]))
}

/** 아이템 이름 칸에 `typed` 를 쳤을 때 목록 줄의 그림 주소. 칸 아래 목록과 같은 맞추기다 */
function suggestImages(typed: string): readonly string[] {
  return sources(catalogMatches(inventoryCatalog(), typed).map((match) => match.icon))
}

/** 지출 분류를 눌렀을 때 항목 격자의 그림 주소. 격자와 같은 묶음이다 */
function catalogImages(category: SpendCategoryKey): readonly string[] {
  return sources(spendGroupsOf(category, TODAY).flatMap((group) => group.choices.map((choice) => getAssetImage(choice.iconAssetId))))
}

/** 창과 그 창에서 차례로 하는 것 */
interface ModalStep {
  readonly modal: ReactNode
  readonly names?: readonly string[]
  readonly focus?: { readonly label: string; readonly text?: string }
  /** 누른 뒤에야 서는 그림의 주소 */
  readonly images?: readonly string[]
}

/** 누른 뒤에야 서는 그림의 주소. 아이템 이름 칸에 친 글이 있으면 칸 아래 목록의 그림이다 */
function imagesOf(step: ModalStep): readonly string[] | undefined {
  return step.focus?.text === undefined ? step.images : suggestImages(step.focus.text)
}

/** 주간 페이지 위에 창을 띄운 그림 */
function modalOverPage(step: ModalStep): Scene['render'] {
  return (theme) => (
    <Pressed names={step.names} focus={step.focus}>
      <CashbookPage theme={theme} view={WEEKLY}>
        {step.modal}
      </CashbookPage>
    </Pressed>
  )
}

/** 창이 뜬 장면. 주간 페이지를 화면 한 장으로 자르고 그 위에 창을 띄운다 */
function modalScene(name: string, step: ModalStep): Scene {
  return { name, width: PAGE_WIDTH, height: VIEWPORT_HEIGHT, images: imagesOf(step), render: modalOverPage(step) }
}

/** 좁은 폭의 창 장면. 줄과 칸이 좁은 폭에서 접히는 창만 둔다 */
function phoneModal(name: string, step: ModalStep): Scene {
  return narrowScene('phone', name, modalOverPage(step), { images: imagesOf(step) })
}

/** 창만 그린 칸. 창 장면과 같은 창에서 같은 것을 한다. 가계부 창은 높이가 716 으로 정해져 있어 칸 높이가 모두 같다 */
function modalCell(name: string, step: ModalStep): Scene {
  return {
    ...windowScene(name, 480, 796, () => (
      <Pressed names={step.names} focus={step.focus}>
        {step.modal}
      </Pressed>
    )),
    images: imagesOf(step),
  }
}

/**
 * 새 수입 기록 창에서 차례로 누르는 것
 * @param images 누른 뒤에야 서는 그림의 주소
 */
function income(names?: readonly string[], images?: readonly string[]): ModalStep {
  return { modal: <RecordModal kind="income" />, names, images }
}

/**
 * 새 지출 기록 창에서 차례로 누르는 것
 * @param images 누른 뒤에야 서는 그림의 주소
 */
function spend(names?: readonly string[], images?: readonly string[]): ModalStep {
  return { modal: <RecordModal kind="spend" />, names, images }
}

/** 고치는 창. 그날 목록의 손입력 줄을 누르면 뜬다 */
const EDIT_ITEM_SALE = <RecordModal kind="income" editing={{ kind: 'income', record: ITEM_SALE.record }} />

/** 서버가 고친 기록을 받지 않았을 때의 토스트. 닫을 때까지 남는다 */
const EDIT_FAILED: ToastItem = { id: 'cashbook-edit-failed', variant: 'error', message: CASHBOOK_FAILURES.edit, duration: null }

/** 창 장면과 `Web/Modal` 의 가계부 섹션이 함께 쓰는 창 단계 */
const STEP = {
  incomeCategory: income(),
  spendCategory: spend(),
  hunt: income(['사냥'], sources(MESO_BOOSTS.map((boost) => mesoBoostIconOf(boost.id)))),
  huntHands: income(['사냥', '핸즈']),
  huntManual: income(['사냥', '직접 입력'], sources([mesoBoostIconOf('potion')])),
  lootFragment: income(['사냥 전리품 판매', '캐릭터 고르기', '강은호845개845개']),
  lootCore: income(['사냥 전리품 판매', '코어', '캐릭터 고르기', '진격캐넌42개42개']),
  lootConsumable: income(
    ['사냥 전리품 판매', '소비', '캐릭터 고르기', '강은호'],
    sources(huntLootOn(TODAY).flatMap((item) => (item.type === 'consumable' ? [getAssetImage(item.iconAssetId)] : []))),
  ),
  otherIncome: income(['기타']),
  mepo: income(['기타', '메포']),
  editHunt: { modal: <RecordModal kind="income" editing={{ kind: 'income', record: HUNT.record }} /> },
  editHuntSaving: { modal: <RecordModal kind="income" editing={{ kind: 'income', record: HUNT.record }} waiting />, names: ['수정'] },
  editHuntRemoving: { modal: <RecordModal kind="income" editing={{ kind: 'income', record: HUNT.record }} waiting />, names: ['삭제'] },
  editCoreHunt: { modal: <RecordModal kind="income" editing={{ kind: 'income', record: CORE_HUNT.record }} /> },
  editHandsHunt: { modal: <RecordModal kind="income" editing={{ kind: 'income', record: HANDS_HUNT.record }} /> },
  editItemSale: { modal: EDIT_ITEM_SALE },
  amount: { modal: EDIT_ITEM_SALE, focus: { label: '판매 대금' } },
  matchedName: { modal: EDIT_ITEM_SALE, focus: { label: '판매 아이템', text: '익셉셔널' } },
  unknownName: { modal: EDIT_ITEM_SALE, focus: { label: '판매 아이템', text: '크로노스 망토' } },
  contentCatalog: spend(['컨텐츠'], catalogImages('content')),
  eventCatalog: spend(['이벤트·BM'], catalogImages('event_bm')),
  buffCatalog: spend(['버프'], catalogImages('buff')),
  scrollCatalog: spend(['주문서'], catalogImages('scroll')),
  highMountain: spend(['컨텐츠', '하이마운틴'], sources([appImage('selazar_coin')])),
  monsterPark: spend(['컨텐츠', '몬스터 파크']),
  bossKiller: spend(['버프', '보스 킬러 비약']),
  magicalScroll: spend(['주문서', '매지컬 주문서', '캐릭터 고르기', '강은호']),
  itemPurchase: spend(['아이템 구매']),
  symbol: spend(['심볼 강화']),
  hexa: spend(['헥사 매트릭스']),
  otherSpend: spend(['기타']),
  bossTransfer: spend(['주간 보스 수입 이전']),
  mesoMarketFee: spend(['메소마켓 환전 수수료']),
} satisfies Record<string, ModalStep>

/** `Web/Modal` 의 가계부 섹션 칸. Figma 창 이름과 창 단계다 */
/** 대리강화로 낸 금액으로 보정한 장비. 앱이 매긴 금액이 82.1억이고 낸 금액이 51억이다 */
const CORRECTED_CAPE: EnhancedItem = {
  totalId: 'b4c1e8a2-6f3d-4e97-a5b0-2d7c9e1f4a63',
  itemKey: 'eternel_thief_cape',
  targetItem: '에테르넬 시프케이프',
  count: 87,
  costMeso: 5_100_000_000,
  apiCostMeso: 8_214_500_000,
  corrected: true,
  fromStar: 17,
  toStar: 22,
}

/** 강은호의 그날 스타포스. 장비 셋 가운데 시프케이프 하나를 보정했다 */
const KANG_EUNHO_STARFORCE: EnhancementDayRecord = {
  kind: 'enhancement',
  category: 'starforce',
  ocid: KANG_EUNHO.ocid,
  characterName: KANG_EUNHO.name,
  payoutMeso: 7_515_000_000,
  count: 132,
  items: [
    CORRECTED_CAPE,
    { totalId: '7e2a9c41-0b5d-4f38-9a16-c3d8e5f2b047', itemKey: 'dreamy_belt', targetItem: '몽환의 벨트', count: 14, costMeso: 1_432_000_000, apiCostMeso: 1_432_000_000, corrected: false, fromStar: 21, toStar: 22 },
    { totalId: 'd9f3b6e0-2c47-4a81-8e5d-f1a07c3b9e26', itemKey: 'giant_terror', targetItem: '거대한 공포', count: 31, costMeso: 983_000_000, apiCostMeso: 983_000_000, corrected: false, fromStar: 18, toStar: 21 },
  ],
}

/** 강화 줄을 편 주간 페이지. 지출 열의 맨 위가 강은호의 스타포스 줄이다 */
const ENHANCEMENT_VIEW: CashbookView = {
  weekly: true,
  records: [KANG_EUNHO_STARFORCE, ...TODAY_RECORDS],
  expandedKey: dayRowFacts(KANG_EUNHO_STARFORCE).key,
}

/** 보정 창. 처음 여는 칸은 기댓값이 비어 있고, 보정한 칸은 보정한 금액과 수정 · 삭제다 */
const CORRECTION_FIRST: ModalStep = {
  modal: (
    <EnhancementCorrectionModal
      item={{ ...CORRECTED_CAPE, costMeso: CORRECTED_CAPE.apiCostMeso, corrected: false }}
      dateKey={TODAY}
      onClose={noop}
    />
  ),
}
const CORRECTION_EDIT: ModalStep = { modal: <EnhancementCorrectionModal item={CORRECTED_CAPE} dateKey={TODAY} onClose={noop} /> }

/** 보정 창의 칸. 창 높이(처음 349 · 보정한 칸 382)에 둘레 40 씩을 더한다 */
const CORRECTION_MODALS: readonly Scene[] = [
  windowScene('EnhancementCorrectionModal · 웹 · 처음', 480, 429, () => CORRECTION_FIRST.modal),
  windowScene('EnhancementCorrectionModal · 웹 · 보정한 칸', 480, 462, () => CORRECTION_EDIT.modal),
]

const MODALS: readonly Scene[] = (
  [
    ['수입 추가 · 분류', STEP.incomeCategory],
    ['지출 추가 · 분류', STEP.spendCategory],
    ['수입 추가 · 사냥', STEP.hunt],
    ['수입 추가 · 사냥 · 핸즈', STEP.huntHands],
    ['수입 추가 · 사냥 · 직접 입력', STEP.huntManual],
    ['수입 추가 · 사냥 전리품 판매 · 조각', STEP.lootFragment],
    ['수입 추가 · 사냥 전리품 판매 · 코어', STEP.lootCore],
    ['수입 추가 · 사냥 전리품 판매 · 소비', STEP.lootConsumable],
    ['수입 추가 · 기타', STEP.otherIncome],
    ['수입 추가 · 기타 · 메포', STEP.mepo],
    ['수입 고치기 · 사냥 직접 입력', STEP.editHunt],
    ['수입 고치기 · 사냥 직접 입력 · 코어가 나오는 지역', STEP.editCoreHunt],
    ['수입 고치기 · 사냥 핸즈', STEP.editHandsHunt],
    ['수입 고치기 · 아이템 판매', STEP.editItemSale],
    ['금액 입력 · 판매 대금', STEP.amount],
    ['아이템 이름 입력 · 맞는 아이템', STEP.matchedName],
    ['아이템 이름 입력 · 목록에 없는 이름', STEP.unknownName],
    ['지출 추가 · 컨텐츠 · 항목', STEP.contentCatalog],
    ['지출 추가 · 이벤트·BM · 항목', STEP.eventCatalog],
    ['지출 추가 · 버프 · 항목', STEP.buffCatalog],
    ['지출 추가 · 주문서 · 항목', STEP.scrollCatalog],
    ['지출 추가 · 컨텐츠 · 하이마운틴', STEP.highMountain],
    ['지출 추가 · 컨텐츠 · 몬스터 파크', STEP.monsterPark],
    ['지출 추가 · 버프 · 보스 킬러 비약', STEP.bossKiller],
    ['지출 추가 · 주문서 · 매지컬 주문서', STEP.magicalScroll],
    ['지출 추가 · 아이템 구매', STEP.itemPurchase],
    ['지출 추가 · 심볼 강화', STEP.symbol],
    ['지출 추가 · 헥사 매트릭스', STEP.hexa],
    ['지출 추가 · 기타', STEP.otherSpend],
    ['지출 추가 · 주간 보스 수입 이전', STEP.bossTransfer],
    ['지출 추가 · 메소마켓 환전 수수료', STEP.mesoMarketFee],
  ] as const
).map(([name, step]) => modalCell(`CashbookModal · 웹 · ${name}`, step))

/** 월간 달력의 첫 주 칸. 내린 뒤 ＋ 장면이 이 칸의 위끝을 칸 상자의 위끝에 맞춘다 */
const FIRST_DAY_LABEL = formatDayLabel(`${MONTH}-01`)

/**
 * 월간 페이지를 달력 첫 주가 화면 위끝에 오도록 민다. 칸 상자가 캔버스에서 줄어 그려져도 같은 자리에 서게, 잰 거리를 칸 상자의 배율로
 * 나눈다
 */
function pushToCalendar(root: HTMLElement): void {
  const cell = root.closest<HTMLElement>('.canvas-theme')
  const page = root.querySelector<HTMLElement>('.canvas-page')
  const day = root.querySelector<HTMLElement>(`button[aria-label="${FIRST_DAY_LABEL}"]`)
  if (cell === null || page === null || day === null) return
  const box = cell.getBoundingClientRect()
  const scale = box.width / cell.offsetWidth
  page.style.marginTop = `${-(day.getBoundingClientRect().top - box.top) / scale}px`
}

/** 내린 뒤 ＋ 를 연 장면. 머리 줄이 칸 밖으로 밀려 ＋ 가 서고, 가방이 그 위로 비킨다 */
const SPEED_DIAL_SCENE: Scene = {
  name: '월간을 내려 머리 줄이 화면 밖으로 나간 뒤 ＋ 를 누르면',
  width: PAGE_WIDTH,
  height: VIEWPORT_HEIGHT,
  render: (theme) => (
    <Pressed names={['기록 추가']} before={pushToCalendar}>
      <CashbookPage theme={theme} view={MONTHLY} speedDial />
    </Pressed>
  ),
}

function board(id: string, title: string, items: readonly Scene[]): Board {
  return { id, title, themes: BOTH, items }
}

/** 기록 시작일 장면의 시작일. 화요일이라 시작 주 목요일은 11월 19일이다 */
const START = '2026-11-24'
const START_WEEK = resetWeekStartOf(START)

/** 그날 보이는 기록. 시작 주 목요일 앞은 없고, 시작일 앞은 넥슨에서 받은 보스 결정석 · 드롭 판매만 선다 */
function visibleOn(dateKey: string, records: readonly DayRecord[]): readonly DayRecord[] {
  if (dateKey < START_WEEK) return []
  if (dateKey < START) return records.filter((record) => record.kind === 'bossCrystal' || record.kind === 'dropSale')
  return records
}

const START_AMOUNTS: CalendarAmounts = Object.fromEntries(
  Object.entries(LEDGER_DAYS)
    .filter(([dateKey]) => dateKey.startsWith('2026-11-'))
    .map(([dateKey, records]) => [dateKey, dayTotalsOf(visibleOn(dateKey, records))]),
)

/** 시작 주 목요일과 시작일 사이에서 보스 기록이 있는 날 */
const BOSS_ONLY_DAY =
  ['2026-11-19', '2026-11-20', '2026-11-21', '2026-11-22', '2026-11-23'].find((dateKey) => visibleOn(dateKey, LEDGER_DAYS[dateKey] ?? []).length > 0) ??
  '2026-11-20'

const START_MONTHLY: CashbookView = { weekly: false, records: TODAY_RECORDS, amounts: START_AMOUNTS, startDateKey: START }
const START_WEEKLY: CashbookView = {
  weekly: true,
  records: visibleOn(BOSS_ONLY_DAY, LEDGER_DAYS[BOSS_ONLY_DAY] ?? []),
  amounts: START_AMOUNTS,
  selectedDateKey: BOSS_ONLY_DAY,
  startDateKey: START,
}

export const page: CanvasPage = {
  name: 'Web/가계부',
  rows: [
    [
      board('web-cashbook-weekly', '가계부 · 주간', [
        pageScene('이번 주 · 11월 26일 고름', 1493, WEEKLY),
        pageScene('보스 결정석 줄을 펴면', 1573, CRYSTAL_VIEW),
      ]),
    ],
    [board('web-cashbook-monthly', '가계부 · 월간', [pageScene('이번 달 · 11월 26일 고름', 1717, MONTHLY)])],
    [
      board('web-cashbook-start', '가계부 · 기록 시작일 11월 24일(화) · 시작 주 목요일 11월 19일', [
        pageScene('월간 · 19일 앞은 흐린 칸 · 이전 달 잠김', 1717, START_MONTHLY),
        pageScene(`주간 · 시작 주 · ${formatDayLabel(BOSS_ONLY_DAY)} 고름 · 보스 기록만`, 1429, START_WEEKLY),
      ]),
    ],
    [
      board('web-cashbook-enhancement', '가계부 · 강화 줄 펼침 · 보정', [
        pageScene('스타포스 줄을 펴면', 1493, ENHANCEMENT_VIEW),
        modalScene('장비 칸을 누르면', CORRECTION_FIRST),
        modalScene('보정한 칸을 누르면', CORRECTION_EDIT),
      ]),
    ],
    [
      board('web-cashbook-empty-day', '가계부 · 수입이나 지출이 없는 날', [
        pageScene('지출 없는 날', 1493, { weekly: true, records: TODAY_RECORDS.filter((record) => record.kind !== 'spend') }),
        pageScene('수입 없는 날', 1115, { weekly: true, records: TODAY_RECORDS.filter((record) => record.kind === 'spend') }),
      ]),
    ],
    [board('web-cashbook-failed', '가계부 · 불러오기 실패', [pageScene('이 기간을 불러오지 못했을 때', 814, { ...WEEKLY, failed: true })])],
    [board('web-cashbook-add-menu', '가계부 · 기록 추가 · 머리 버튼 메뉴 열림', [pageScene('머리 줄의 기록 추가를 누르면', 1493, WEEKLY, ['기록 추가'])])],
    [board('web-cashbook-speed-dial', '가계부 · 기록 추가 · 내린 뒤 ＋ 열림', [SPEED_DIAL_SCENE])],
    [board('web-cashbook-income-category', '가계부 · 수입 추가 · 분류', [modalScene('메뉴의 수입을 누르면', STEP.incomeCategory)])],
    [board('web-cashbook-spend-category', '가계부 · 지출 추가 · 분류', [modalScene('메뉴의 지출을 누르면', STEP.spendCategory)])],
    [
      board('web-cashbook-income-hunt', '가계부 · 수입 추가 · 사냥', [
        modalScene('간편 입력', STEP.hunt),
        modalScene('핸즈', STEP.huntHands),
        modalScene('직접 입력', STEP.huntManual),
      ]),
    ],
    [
      board('web-cashbook-income-add', '가계부 · 수입 추가', [
        modalScene('사냥 전리품 판매 · 조각 · 강은호 고름', STEP.lootFragment),
        modalScene('사냥 전리품 판매 · 코어 · 진격캐넌 고름', STEP.lootCore),
        modalScene('사냥 전리품 판매 · 소비 · 강은호 고름', STEP.lootConsumable),
        modalScene('기타', STEP.otherIncome),
        modalScene('기타 · 메포', STEP.mepo),
      ]),
    ],
    [
      board('web-cashbook-income-edit', '가계부 · 수입 고치기', [
        modalScene('사냥 · 직접 입력', STEP.editHunt),
        modalScene('사냥 · 직접 입력 · 코어가 나오는 지역', STEP.editCoreHunt),
        modalScene('사냥 · 핸즈', STEP.editHandsHunt),
        modalScene('아이템 판매', STEP.editItemSale),
        modalCell('수정을 누르면 서버 답을 기다린다', STEP.editHuntSaving),
        modalCell('삭제를 누르면 서버 답을 기다린다', STEP.editHuntRemoving),
        modalScene('서버가 받지 않으면 창을 연 채 알린다', {
          modal: (
            <>
              {STEP.editHunt.modal}
              <ToastList toasts={[EDIT_FAILED]} onDismiss={noop} />
            </>
          ),
        }),
      ]),
    ],
    [board('web-cashbook-amount', '가계부 · 입력 방식 · 금액 입력', [modalScene('판매 대금 칸에 들어가면', STEP.amount)])],
    [
      board('web-cashbook-item-name', '가계부 · 입력 방식 · 아이템 이름 입력', [
        modalScene('맞는 아이템이 있는 이름', STEP.matchedName),
        modalScene('목록에 없는 이름', STEP.unknownName),
      ]),
    ],
    [
      board('web-cashbook-spend-catalog', '가계부 · 지출 추가 · 항목', [
        modalScene('컨텐츠', STEP.contentCatalog),
        modalScene('이벤트·BM', STEP.eventCatalog),
        modalScene('버프', STEP.buffCatalog),
        modalScene('주문서', STEP.scrollCatalog),
      ]),
    ],
    [
      board('web-cashbook-spend-form', '가계부 · 지출 추가 · 폼', [
        modalScene('하이마운틴', STEP.highMountain),
        modalScene('몬스터 파크', STEP.monsterPark),
        modalScene('보스 킬러 비약', STEP.bossKiller),
        modalScene('매지컬 주문서 · 강은호 고름', STEP.magicalScroll),
        modalScene('아이템 구매', STEP.itemPurchase),
      ]),
    ],
    [
      board('web-cashbook-spend-form-more', '가계부 · 지출 추가 · 폼 · 이어서', [
        modalScene('심볼 강화', STEP.symbol),
        modalScene('헥사 매트릭스', STEP.hexa),
        modalScene('기타', STEP.otherSpend),
        modalScene('주간 보스 수입 이전', STEP.bossTransfer),
        modalScene('메소마켓 환전 수수료', STEP.mesoMarketFee),
      ]),
    ],
    [
      board('web-cashbook-phone', '가계부 · 좁은 폭', [
        narrowScene('phone', '주간', (theme) => <CashbookPage theme={theme} view={WEEKLY} />, { height: 1878 }),
        narrowScene('phone', '월간', (theme) => <CashbookPage theme={theme} view={MONTHLY} />, { height: 2102 }),
        narrowScene('phone', '떠 있는 ＋ 를 누르면', (theme) => (
          <Pressed names={['기록 추가']}>
            <CashbookPage theme={theme} view={WEEKLY} />
          </Pressed>
        )),
        phoneModal('지출 추가 · 분류', STEP.spendCategory),
        phoneModal('수입 추가 · 사냥 · 핸즈', STEP.huntHands),
        phoneModal('지출 추가 · 컨텐츠 · 항목', STEP.contentCatalog),
      ]),
      board('web-cashbook-mid', '가계부 · 중간 폭', [
        narrowScene('mid', '주간', (theme) => <CashbookPage theme={theme} view={WEEKLY} />, { height: 1705 }),
        narrowScene('mid', '월간', (theme) => <CashbookPage theme={theme} view={MONTHLY} />, { height: 2009 }),
      ]),
    ],
  ],
  modals: [...MODALS, ...CORRECTION_MODALS],
}
