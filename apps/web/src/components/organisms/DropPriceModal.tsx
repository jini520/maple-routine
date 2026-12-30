'use client'

import { chainConfirmLabels, dropPriceCardRequest, type PriceEdit } from '@maple-routine/core/features/boss-profit/drop-price-card'
import type { DropPriceEntry, DropPriceGroup, DropPriceState } from '@maple-routine/core/features/boss-profit/drop-price-store'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import type { LoadedFeeContext } from '@maple-routine/core/features/mvp-grade/fee-context'
import { isSaveRejected } from '@maple-routine/core/features/manual-save/run'
import { useToastStore } from '@maple-routine/core/features/toast/store'
import { appImage, dropItemIconOf } from '@maple-routine/core/lib/assets/asset-lookup'
import { formatMesoShort } from '@maple-routine/core/lib/boss/boss-profit-delta'
import {
  formatBossProfitPeriodLabel,
  getAdjacentPeriodKey,
  getCurrentBossProfitPeriod,
  isEarliestNavigablePeriod,
  isLatestPeriod,
} from '@maple-routine/core/lib/boss/boss-profit-period'
import { dropItemNameOf } from '@maple-routine/core/lib/drop/drop-items'
import { dropPayoutMeso, dropSplitLabel } from '@maple-routine/core/lib/drop/drop-price'
import { mesoValueOf } from '@maple-routine/core/lib/meso-input/meso-pad'
import type { RecordedDrop } from '@maple-routine/core/types/drops'
import type { FeesValue, ShareValue } from '@maple-routine/core/types/input-card'
import { CircleQuestionMark, PackageOpen, Plus } from 'lucide-react'
import { useEffect, useId, useState, type Dispatch, type SetStateAction } from 'react'

import { imageSrc } from '../../lib/image-ref'
import { useNowMs } from '../../lib/use-now'
import { DifficultyBadge } from '../atoms/DifficultyBadge'
import { IconButton } from '../atoms/IconButton'
import { Spinner } from '../atoms/Spinner'
import { CharacterFace } from '../molecules/CharacterFace'
import { EmptyState } from '../molecules/EmptyState'
import { ErrorState } from '../molecules/ErrorState'
import { LoadingState } from '../molecules/LoadingState'
import { PeriodStepper } from '../molecules/PeriodStepper'
import { FaqModal } from './FaqModal'
import { ModalFrame } from './ModalFrame'
import { PageTitleRow } from './PageTitleRow'
import { PriceEntryStep } from './PriceEntryStep'

const TITLE = '아이템 가격 입력'

/** 지금을 다시 읽는 간격. 주 경계를 넘으면 이번 주와 다음 기간 막힘이 바뀐다 */
const NOW_TICK_MS = 60_000

/** 아이템 가격 입력 창이 배선에서 받는 값. 가격 입력 목록 스토어의 상태 · 읽기 · 저장과 MVP 등급 */
export interface DropPriceSource extends Pick<DropPriceState, 'status' | 'periodKey' | 'groups' | 'load' | 'savePrice' | 'excludePrice'> {
  readonly gradeContext: LoadedFeeContext | null
}

/** 가격 연쇄. `items` 는 이 연쇄가 도는 전부, `index` 는 지금 자리, `edits` 는 이 연쇄 안에서 매긴 값이다. `seq` 가 바뀌면 가격 단계를 새로 세운다 */
export interface PriceChain {
  items: DropPriceEntry[]
  index: number
  edits: Map<number, PriceEdit>
  seq: number
}

/** 목록이 놓인 바탕에 따른 묶음과 그 안 칸의 바탕색. 창은 `panel` 판 위이고 페이지는 `bg` 위라 둘이 서로 바뀐다 */
interface Surface {
  readonly group: string
  readonly cell: string
}
const WINDOW_SURFACE: Surface = { group: 'bg-field', cell: 'bg-panel' }
const PAGE_SURFACE: Surface = { group: 'bg-panel', cell: 'bg-field' }

/** 창의 높이와 여백. 좁은 폭은 빠른 금액 칩이 두 줄이라 더 높다 */
const FRAME_CLASS = 'h-[558px] gap-4 rounded-[28px] p-[22px] phone:h-[600px]'

function characterTotal(group: DropPriceGroup): number {
  return group.entries.reduce((sum, entry) => sum + dropPayoutMeso(entry.drop), 0)
}

/**
 * 기록의 가격 상태. 셋을 색이 아니라 모양으로 가른다(옅은 알약 · 회색 알약 · 바탕 없는 글자). 미입력 자리에 `0` 을 쓰지 않는다. 값을 모르는
 * 것과 0메소인 것은 다른 사실이다. 금액은 판매 총액이 아니라 내 몫이라 줄을 더하면 위의 아이템 수입이 나온다.
 *
 * @param grayPill 회색 알약의 바탕. 줄의 바탕과 달라야 알약이 보인다
 */
function PriceStatePill({ drop, grayPill }: { readonly drop: RecordedDrop; readonly grayPill: string }) {
  if (drop.priceState === 'entered') {
    return (
      <span className="flex h-[26px] shrink-0 items-center rounded-full bg-accent-soft px-2.5 text-xs font-bold text-accent-ink tabular-nums">
        {formatMesoShort(dropPayoutMeso(drop))}
      </span>
    )
  }
  if (drop.priceState === 'excluded') {
    return <span className={`flex h-[26px] shrink-0 items-center rounded-full px-2.5 text-xs text-text-subtle ${grayPill}`}>기록 안함</span>
  }
  return (
    <span className="flex h-[26px] shrink-0 items-center gap-0.5 pr-[3px] pl-1.5 text-xs font-semibold text-accent-ink">
      <Plus size={13} strokeWidth={2.5} aria-hidden="true" />
      입력
    </span>
  )
}

/** 요약의 건수 칸. 수가 위, 상태 이름이 아래다. 좁은 폭은 셋이 한 줄을 고르게 나눈다 */
function SummaryCount({ label, count, tone, cell }: { readonly label: string; readonly count: number; readonly tone: string; readonly cell: string }) {
  return (
    <div className={`flex w-[84px] flex-col rounded-[10px] px-2.5 py-[5px] phone:w-auto phone:flex-1 ${cell}`}>
      <span className={`text-sm font-bold tabular-nums ${tone}`}>{`${count}건`}</span>
      <span className="text-xs text-text-muted">{label}</span>
    </div>
  )
}

/**
 * 기록 한 줄. 줄 전체가 버튼이고 입력이든 수정이든 같은 자리를 누른다. 상자 이름은 쓰지 않는다. 길어서 아이템 이름과 보스를 밀어낸다. 나눈
 * 몫은 값을 매긴 기록에만 붙는다. 미입력에 `1인` 이 서면 이미 정해진 값처럼 읽힌다.
 */
function EntryRow({ entry, surface, onSelect }: { readonly entry: DropPriceEntry; readonly surface: Surface; readonly onSelect: () => void }) {
  const { drop } = entry
  const icon = dropItemIconOf(drop.itemKey)
  const itemName = dropItemNameOf(drop.itemKey, drop.itemName)
  const split = dropSplitLabel(drop)
  return (
    <button
      type="button"
      aria-label={`${itemName} 가격 입력`}
      onClick={onSelect}
      className={`flex w-full items-center gap-2 rounded-[10px] px-2.5 py-2 text-left hover:bg-hover ${surface.cell}`}
    >
      {icon === null ? <span className="size-8 shrink-0 rounded-md bg-hover" /> : <img src={imageSrc(icon)} alt="" className="size-8 shrink-0 object-contain" />}
      <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
        <span className="flex items-center gap-1.5">
          <span className="truncate text-sm font-bold text-text">{`${itemName}${drop.ringLevel === undefined ? '' : ` ${drop.ringLevel}레벨`}`}</span>
          {drop.quantity > 1 ? <span className="shrink-0 text-11 text-text-muted tabular-nums">{`×${drop.quantity}`}</span> : null}
        </span>
        <span className="flex items-center gap-[5px]">
          <DifficultyBadge difficulty={entry.difficulty} size="card" />
          <span className="truncate text-xs text-text-muted">{`${entry.bossName}${split === null ? '' : ` · ${split}`}`}</span>
        </span>
      </span>
      <PriceStatePill drop={drop} grayPill={surface.group} />
    </button>
  )
}

/**
 * 아이템 가격 입력 창. 앱의 `DropPriceScreen` 을 480 창에 옮긴 것이다. 기간 → 캐릭터 → 기록 목록에서 기록을 누르거나 `미입력 N건 이어서 입력`
 * 을 누르면 같은 창 안에서 가격 단계로 바뀐다. 가격 단계의 닫기 · Esc 는 목록으로 돌아간다.
 *
 * `page` 면 목록이 본문 자리에 서는 페이지이고 가격 단계만 그 위의 창이다. 본문을 숨기고 방문 기록을 더하는 것은 배선이 한다. 휴대폰의 뒤로
 * 가기가 가격 단계부터 닫아야 해서 가격 연쇄도 배선이 든다.
 *
 * 보스 수입이 보던 주로 열린다. 주간 키 조회가 그 주에 서는 월간 보스 드롭도 함께 읽는다. 가격 카드와 저장은 앱과 같은 core 스토어다.
 *
 * @example
 * <DropPriceModal
 *   periodKey={periodKey}
 *   source={{ status, periodKey: readPeriodKey, groups, load, savePrice, excludePrice, gradeContext }}
 *   chain={chain}
 *   onChangeChain={setChain}
 *   onClose={close}
 * />
 */
export function DropPriceModal({
  periodKey,
  source,
  page = false,
  chain,
  onChangeChain,
  onClose,
}: {
  readonly periodKey: string
  readonly source: DropPriceSource
  /** 목록이 본문 자리에 서는 페이지인가 */
  readonly page?: boolean
  /** 지금 도는 가격 연쇄. `null` 이면 목록이다 */
  readonly chain: PriceChain | null
  readonly onChangeChain: Dispatch<SetStateAction<PriceChain | null>>
  readonly onClose: () => void
}) {
  const titleId = useId()
  const faq = useFaqSheet('drop-price')
  const [faqOpen, setFaqOpen] = useState(false)
  const { status, periodKey: readPeriodKey, groups, load, savePrice, excludePrice, gradeContext } = source
  const now = new Date(useNowMs(NOW_TICK_MS))
  const [week, setWeek] = useState(periodKey)
  /** 가격 단계의 저장이 서버 답을 기다리는 중 */
  const [saving, setSaving] = useState(false)
  const currentWeek = getCurrentBossProfitPeriod('weekly', now).periodKey

  useEffect(() => {
    void load(week)
  }, [load, week])

  const allEntries = groups.flatMap((group) => group.entries)
  const total = allEntries.reduce((sum, entry) => sum + dropPayoutMeso(entry.drop), 0)
  const entered = allEntries.filter((entry) => entry.drop.priceState === 'entered').length
  const excluded = allEntries.filter((entry) => entry.drop.priceState === 'excluded').length
  const unpriced = allEntries.length - entered - excluded
  const mesoPouch = appImage('meso_pouch')
  const periodLabel = formatBossProfitPeriodLabel('weekly', week, now)
  // 스토어는 창을 닫아도 남아 있어 `status` 만 보면 지난번 기간의 `ready` 를 이 기간의 사실로 읽는다. 기록이 있는데 빈 안내가 한 번 번쩍인다.
  const readThisPeriod = status === 'ready' && readPeriodKey === week

  function openPriceStep(items: DropPriceEntry[]): void {
    onChangeChain({ items, index: 0, edits: new Map(), seq: 1 })
  }

  /** 같은 연쇄의 다른 자리로. 끝을 넘으면 목록이다. 저장을 기다리는 동안 닫았거나 다른 기록을 열었으면 그대로 둔다 */
  function goTo(current: PriceChain, to: number, edits: Map<number, PriceEdit>): void {
    const next = current.items[to] === undefined ? null : { items: current.items, index: to, edits, seq: current.seq + 1 }
    onChangeChain((shown) => (shown === current ? next : shown))
  }

  /**
   * 쓰고 나서 그 자리로. 서버가 받지 않으면 알리고 넘어가지 않는다. 넘어가면 못 쓴 건을 지나친다. 다른 기기 때문에 거절되면 저장이 문구를
   * 띄웠으니 목록으로 돌아간다. 다시 눌러도 같은 답이기 때문이다. 기다리는 동안은 창을 닫지 못한다.
   */
  async function runWrite(write: () => Promise<void>, current: PriceChain, to: number, edits: Map<number, PriceEdit>): Promise<void> {
    setSaving(true)
    try {
      await write()
      goTo(current, to, edits)
    } catch (error) {
      if (isSaveRejected(error)) onChangeChain((shown) => (shown === current ? null : shown))
      else useToastStore.getState().showError('가격을 저장하지 못했습니다')
    } finally {
      setSaving(false)
    }
  }

  function priceStep(current: PriceChain) {
    const { items, index, edits } = current
    const target = items[index]
    if (target === undefined) return null
    const edit = edits.get(index)

    /** 값을 쓰고 자리를 옮긴다. 빈 칸이나 0 이면 쓰지 않고 옮기기만 한다. 0메소는 매긴 것이 아니다. 쓸 때는 약속을 돌려줘서 가격 단계가 기다린다 */
    function move(to: number, next: string, share?: ShareValue, fees?: FeesValue): void | Promise<void> {
      if (next === '' || mesoValueOf(next) === 0) {
        goTo(current, to, edits)
        return
      }
      const meso = mesoValueOf(next)
      const split = share ?? target.defaultShare
      const nextEdits = new Map(edits).set(index, { meso, share: split, fees })
      return runWrite(() => savePrice(target, meso, split, fees), current, to, nextEdits)
    }

    const request = dropPriceCardRequest({
      target,
      characterName: groups.find((group) => group.ocid === target.ocid)?.characterName ?? '',
      edit,
      gradeContext,
      labels: chainConfirmLabels(items, index, edits, (entry) => entry.drop.priceState === 'entered'),
      onExclude: () => {
        const nextEdits = new Map(edits)
        nextEdits.delete(index)
        return runWrite(() => excludePrice(target), current, index + 1, nextEdits)
      },
      prev: index > 0 ? { label: `이전(${index}/${items.length})`, onPress: (next, share, fees) => move(index - 1, next, share, fees) } : undefined,
      onConfirm: (next, share, fees) => move(index + 1, next, share, fees),
    })
    return <PriceEntryStep key={current.seq} request={request} />
  }

  const surface = page ? PAGE_SURFACE : WINDOW_SURFACE
  const closeStep = () => {
    if (!saving) onChangeChain(null)
  }

  function body() {
    if (status === 'failed') {
      // 실패를 빈 목록으로 꾸미지 않는다.
      const failed = (
        <ErrorState
          title="가격 기록을 불러오지 못했습니다"
          description="기기에 저장된 기록을 읽지 못했습니다. 다시 시도해주세요."
          action={{ label: '다시 시도', onClick: () => void load(week) }}
        />
      )
      return page ? <div className="rounded-[14px] bg-panel py-6">{failed}</div> : failed
    }
    if (!readThisPeriod) {
      if (page) return <LoadingState message="불러오고 있어요" size="page" />
      return (
        <div className="flex flex-1 flex-col items-center justify-center gap-3">
          <Spinner size={24} />
          <p className="text-xs text-text-muted">불러오고 있어요</p>
        </div>
      )
    }
    if (allEntries.length === 0) {
      return <EmptyState icon={PackageOpen} title="이 주에 기록된 아이템이 없습니다" description="보스 수입에서 아이템을 먼저 기록하면 여기서 값을 매길 수 있습니다" />
    }
    return (
      <>
        {/* 금액이 길어 건수와 한 줄에 안 들면 건수가 아래 줄로 내려간다 */}
        <div className={`flex flex-wrap items-center gap-x-[13px] gap-y-2.5 rounded-[14px] px-4 py-[13px] ${surface.group}`}>
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-bold text-text-muted">이 주 아이템 수입</span>
            <span className="flex items-center gap-2">
              {mesoPouch === null ? null : <img src={imageSrc(mesoPouch)} alt="" className="size-7 shrink-0 object-contain" />}
              <span className="flex items-baseline gap-[3px] whitespace-nowrap">
                <span className="text-2xl font-bold text-accent-ink tabular-nums">{total.toLocaleString()}</span>
                <span className="text-xs text-text-muted">메소</span>
              </span>
            </span>
          </div>
          <span className="flex-1" />
          {/* 입력은 값을 입력한 것만 센다. 기록 안함은 값을 매기지 않기로 한 결정이다 */}
          <div className="flex gap-[5px] phone:w-full">
            <SummaryCount label="입력" count={entered} tone="text-text" cell={surface.cell} />
            <SummaryCount label="미입력" count={unpriced} tone="text-accent-ink" cell={surface.cell} />
            <SummaryCount label="기록 안함" count={excluded} tone="text-text-subtle" cell={surface.cell} />
          </div>
        </div>
        {/* 요약 바로 아래다. 목록 끝에 두면 기록이 열 건만 넘어도 손이 닿지 않는다 */}
        {unpriced > 0 ? (
          <button
            type="button"
            onClick={() => openPriceStep(allEntries.filter((entry) => entry.drop.priceState === undefined))}
            className="h-[39px] w-full shrink-0 rounded-full bg-accent text-base font-bold text-on-accent hover:brightness-95 phone:h-[43px]"
          >
            {`미입력 ${unpriced}건 이어서 입력`}
          </button>
        ) : null}
        <div className={page ? 'flex flex-col gap-2.5' : '-mx-[22px] flex min-h-0 flex-col gap-2.5 overflow-y-auto px-[22px]'}>
          {groups.map((group) => (
            <section key={group.ocid} aria-label={group.characterName} className={`flex shrink-0 flex-col rounded-[14px] pb-2.5 ${surface.group}`}>
              <div className="flex items-center gap-2.5 px-[13px] py-2.5">
                <CharacterFace imageUrl={group.imageUrl} name={group.characterName} size={32} overFrame mirrored />
                <span className="min-w-0 flex-1 truncate text-sm font-bold text-text">{group.characterName}</span>
                <span className="shrink-0 text-sm font-bold text-text tabular-nums">{`${characterTotal(group).toLocaleString()} 메소`}</span>
              </div>
              <div className="flex flex-col gap-1.5 px-2.5">
                {group.entries.map((entry) => (
                  <EntryRow key={entry.id} entry={entry} surface={surface} onSelect={() => openPriceStep([entry])} />
                ))}
              </div>
            </section>
          ))}
        </div>
      </>
    )
  }

  const stepper = (
    <div className="flex justify-center">
      <PeriodStepper
        size="sm"
        primary={periodLabel.primary}
        secondary={periodLabel.secondary}
        prev={{ label: '이전 기간', disabled: isEarliestNavigablePeriod('weekly', week), onClick: () => setWeek(getAdjacentPeriodKey('weekly', week, 'prev')) }}
        next={{ label: '다음 기간', disabled: isLatestPeriod('weekly', week, now), onClick: () => setWeek(getAdjacentPeriodKey('weekly', week, 'next')) }}
        jumpForward={{ label: '이번 주로 이동', disabled: week === currentWeek, onClick: () => setWeek(currentWeek) }}
      />
    </div>
  )

  if (page) {
    return (
      <>
        <div className="flex flex-col gap-4 phone:px-4">
          <PageTitleRow title={TITLE} faq={faq} onBack={onClose} />
          {stepper}
          {body()}
        </div>
        {chain === null ? null : (
          <ModalFrame width={480} labelledBy={titleId} onClose={closeStep} className={FRAME_CLASS}>
            <div className="flex items-center gap-[5px]">
              <h2 id={titleId} className="min-w-0 flex-1 truncate text-lg font-bold text-text">
                {TITLE}
              </h2>
              <IconButton label="닫기" icon="x" disabled={saving} onClick={closeStep} />
            </div>
            {priceStep(chain)}
          </ModalFrame>
        )}
      </>
    )
  }

  const back = chain === null ? onClose : closeStep
  return (
    <>
      <ModalFrame width={480} labelledBy={titleId} onClose={back} className={FRAME_CLASS}>
        <div className="flex items-center gap-[5px]">
          <h2 id={titleId} className="truncate text-lg font-bold text-text">
            {TITLE}
          </h2>
          {faq === null ? null : (
            <button type="button" aria-label="자주 묻는 질문" onClick={() => setFaqOpen(true)} className="shrink-0 text-text-muted opacity-70 hover:opacity-100">
              <CircleQuestionMark size={18} strokeWidth={2} aria-hidden="true" />
            </button>
          )}
          <span className="flex-1" />
          <IconButton label="닫기" icon="x" disabled={saving} onClick={back} />
        </div>
        {chain === null ? (
          <>
            {stepper}
            {body()}
          </>
        ) : (
          priceStep(chain)
        )}
      </ModalFrame>
      {faqOpen && faq !== null ? <FaqModal faq={faq} onClose={() => setFaqOpen(false)} /> : null}
    </>
  )
}
