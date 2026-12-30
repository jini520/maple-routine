'use client'

import {
  NO_BOX_PICK,
  boxPickStatus,
  dropDifficultyOptionsOf,
  dropTilesOf,
  findBoxDrop,
  findNormalDrop,
  keepObtainableDrops,
  toggleNormalDrop,
  withBoxResult,
  withoutBoxResult,
  type BoxPick,
} from '@maple-routine/core/features/boss-profit/drop-picks'
import {
  EXCLUDED_PRICE_FIELDS,
  chainConfirmLabels,
  dropPriceCardRequest,
  enteredPriceFields,
  replaceAt,
  type PriceEdit,
} from '@maple-routine/core/features/boss-profit/drop-price-card'
import type { DropEffectStore } from '@maple-routine/core/features/drop-effect/store'
import { useSaveWait } from '@maple-routine/core/features/manual-save/use-save-wait'
import type { LoadedFeeContext } from '@maple-routine/core/features/mvp-grade/fee-context'
import { appImage, dropItemIconOf } from '@maple-routine/core/lib/assets/asset-lookup'
import { getAccessoryBoxContents, getRingBoxContents, isBoxItem } from '@maple-routine/core/lib/boss/boss-drops'
import { bossNameOf } from '@maple-routine/core/lib/boss/bosses'
import { dropItemNameOf, isValuableDropItem } from '@maple-routine/core/lib/drop/drop-items'
import { dropPayoutMeso, formatMesoCompact } from '@maple-routine/core/lib/drop/drop-price'
import { dropPromptOf } from '@maple-routine/core/lib/drop/drop-prompt'
import { getFixedDropIcons, type FixedDropIconSpec } from '@maple-routine/core/lib/drop/fixed-drops'
import { mesoValueOf } from '@maple-routine/core/lib/meso-input/meso-pad'
import type { BossDifficulty } from '@maple-routine/core/types'
import type { DropCandidate, DropCategory, FixedDropGroup, RecordedDrop, SelectableDropCategory } from '@maple-routine/core/types/drops'
import type { FeesValue, ShareValue } from '@maple-routine/core/types/input-card'
import { FlaskConical, PackageOpen, Pin, Sword, type LucideIcon } from 'lucide-react'
import { useEffect, useId, useState, type ReactNode } from 'react'

import { imageSrc } from '../../lib/image-ref'
import { useNowMs } from '../../lib/use-now'
import { Button } from '../atoms/Button'
import { DifficultyBadge } from '../atoms/DifficultyBadge'
import { IconButton } from '../atoms/IconButton'
import { ModalBackButton } from '../atoms/ModalBackButton'
import { Switch } from '../atoms/Switch'
import { QuestionMarkGlyph } from '../atoms/icons'
import { DifficultyExpander } from '../molecules/DifficultyExpander'
import { EmptyState } from '../molecules/EmptyState'
import { DropEffectOverlay, preloadDropEffectFrames } from './DropEffectOverlay'
import { ModalFrame } from './ModalFrame'
import { PriceEntryStep } from './PriceEntryStep'

const CATEGORY_META: Record<SelectableDropCategory, { label: string; icon: LucideIcon }> = {
  equipment: { label: '장비', icon: Sword },
  consumable: { label: '소비', icon: FlaskConical },
}

/** 창의 높이. 타일 목록 · 상자 결과 · 가격 입력 세 단계가 같은 높이라 단계를 오가도 창이 커지거나 움직이지 않는다 */
const FRAME = 'h-[619px]'

/** 지금을 다시 읽는 간격. 그 기간에 서는 타일이 날짜로 바뀐다 */
const NOW_TICK_MS = 60_000

/** 고른 타일의 바탕. 강조색을 옅게 깐다. 다크에서는 22% 가 바탕에 묻혀 30% 다 */
const PICKED_TILE = 'bg-accent/22 dark:bg-accent/30'

/** 이 타일에서 고가 아이템이 나올 수 있는지. 상자는 나오는 결과로 본다. 고가가 아닌 반지 상자에서 고가인 연마석이 나온다 */
function mayDropValuable(candidates: readonly DropCandidate[]): boolean {
  return candidates.some(({ key }) => {
    if (isValuableDropItem(key)) return true
    const results = [...(getRingBoxContents(key)?.rings ?? []), ...(getAccessoryBoxContents(key) ?? [])]
    return results.some((result) => isValuableDropItem(result.key))
  })
}

/** 가격 연쇄. `items` 는 이 연쇄가 도는 전부, `index` 는 지금 자리, `edits` 는 이 연쇄 안에서 매긴 값이다. `seq` 가 바뀌면 가격 단계를 새로 세운다 */
interface PriceChain {
  items: RecordedDrop[]
  index: number
  edits: Map<number, PriceEdit>
  seq: number
}

/**
 * 보스 드롭 기록 창. 앱의 `BossDropSheet` 를 480 창에 옮긴 것이다. 고르기 · 상자 결과 고르기 · 가격 입력 세 단계가 한 창 안에서 바뀐다.
 *
 * 고르는 규칙(그 기간 · 난이도의 타일, 난이도를 바꿀 때 남길 것, 상자 결과)과 가격 카드는 앱과 같은 core 함수다. `추가 완료` 를 눌러야
 * 저장하고, 닫으면 고른 것을 버린다. 앱 시트와 같다.
 *
 * @example <BossDropModal bossKey={row.bossKey} difficulty={row.difficulty} periodKey={row.periodKey} isComplete={row.isComplete} initialDrops={drops} onSave={save} onClose={close} dropEffect={dropEffect} pricing={pricing} />
 */
export function BossDropModal({
  bossKey,
  difficulty,
  periodKey,
  isComplete,
  initialDrops,
  onSave,
  onClose,
  dropEffect,
  pricing,
}: {
  readonly bossKey: string
  /** 그 줄의 난이도. 미완료면 고르개의 처음 값이고, 완료면 그 난이도만 선다. 저장 키는 늘 이 난이도다 */
  readonly difficulty: BossDifficulty
  readonly periodKey: string
  readonly isComplete: boolean
  readonly initialDrops: readonly RecordedDrop[]
  /** 던지면 창을 닫지 않는다. 고른 드롭을 잃지 않는다. 실패 문구는 부른 쪽이 띄운다 */
  readonly onSave: (drops: RecordedDrop[]) => void | Promise<void>
  readonly onClose: () => void
  /** 고가 드롭 연출의 켜기 값과 그 저장. 앱과 같은 설정이다 */
  readonly dropEffect: Pick<DropEffectStore, 'enabled' | 'setEnabled'>
  /** 이 창에서 가격까지 매길 수 있게 할지. 주지 않으면 가격 묻는 줄과 타일의 금액 알약이 서지 않는다. `gradeContext` 는 자동 수수료를 정하는 MVP 등급이다 */
  readonly pricing?: { readonly defaultShare: ShareValue; readonly characterName: string; readonly ocid: string; readonly gradeContext: LoadedFeeContext | null }
}) {
  const titleId = useId()
  const [selected, setSelected] = useState<RecordedDrop[]>(() => [...initialDrops])
  const { waiting, run } = useSaveWait(onClose)
  const [shownDifficulty, setShownDifficulty] = useState<BossDifficulty>(difficulty)
  const [activeBox, setActiveBox] = useState<{ key: string; name: string; category: SelectableDropCategory } | null>(null)
  const [boxPick, setBoxPick] = useState<BoxPick>(NO_BOX_PICK)
  const [chain, setChain] = useState<PriceChain | null>(null)
  // 고가 아이템을 새로 고르면 띄우는 연출. 켜고 끄는 값은 앱과 같은 설정이다.
  const [effect, setEffect] = useState<string | null>(null)
  const { enabled: effectEnabled, setEnabled: setEffectEnabled } = dropEffect
  const nowMs = useNowMs(NOW_TICK_MS)
  const bossName = bossNameOf(bossKey, bossKey)

  const tiles = dropTilesOf(bossKey, shownDifficulty, periodKey, new Date(nowMs))
  const unpriced = selected.filter((drop) => drop.priceState === undefined)
  const prompt = pricing === undefined ? null : dropPromptOf(selected)
  const mayShowEffect = effectEnabled && mayDropValuable(tiles.categories.flatMap((group) => group.candidates))

  // 연출 그림은 서버 주소라 처음에는 받는 시간이 든다. 띄울 수 있는 창이 열리면 미리 받아 둔다.
  useEffect(() => {
    if (mayShowEffect) preloadDropEffectFrames()
  }, [mayShowEffect])

  function selectDifficulty(next: BossDifficulty): void {
    if (next === shownDifficulty) return
    setSelected((prev) => keepObtainableDrops(prev, bossKey, next, periodKey))
    setShownDifficulty(next)
  }

  function tapTile(candidate: DropCandidate): void {
    if (!isBoxItem(candidate.key)) {
      const adding = findNormalDrop(selected, candidate.key) === undefined
      setSelected((prev) => toggleNormalDrop(prev, candidate))
      // 푸는 것과 이미 있던 것에는 띄우지 않는다. 새로 먹은 순간만 연출이다.
      if (adding && effectEnabled && isValuableDropItem(candidate.key)) setEffect(candidate.key)
      return
    }
    // 결과가 든 상자를 다시 누르면 고르기를 열지 않고 결과를 뺀다. 일반 아이템을 다시 눌러 푸는 것과 같다.
    if (findBoxDrop(selected, candidate.key) !== undefined) {
      setSelected((prev) => withoutBoxResult(prev, candidate.key))
      return
    }
    setBoxPick(NO_BOX_PICK)
    setActiveBox({ key: candidate.key, name: candidate.name, category: candidate.category })
  }

  function recordBoxResult(box: { key: string; name: string }, category: DropCategory, itemKey: string, ringLevel?: number): void {
    setSelected((prev) => withBoxResult(prev, box, category, itemKey, ringLevel))
    setActiveBox(null)
    // 상자는 상자가 아니라 나온 결과로 고가를 본다.
    if (effectEnabled && isValuableDropItem(itemKey)) setEffect(itemKey)
  }

  /**
   * 가격 칸만 갈아 끼운다. 같은 아이템을 둘 먹은 기록을 가르려고 객체 정체(===)로 찾는다. 갈아 끼운 새 기록을 돌려주고, 연쇄의 목록도 그것으로
   * 바꿔야 그 자리로 돌아와 다시 고친 값이 기록을 찾는다.
   */
  function applyPrice(target: RecordedDrop, patch: Partial<RecordedDrop>): RecordedDrop {
    const next = { ...target, ...patch }
    setSelected((prev) => prev.map((drop) => (drop === target ? next : drop)))
    return next
  }

  /** 가격 단계를 그 자리로 연다. 자리를 벗어나면 고르기로 돌아간다 */
  function openPriceStep(items: RecordedDrop[], index: number, edits = new Map<number, PriceEdit>()): void {
    if (items[index] === undefined) {
      setChain(null)
      return
    }
    setChain((prev) => ({ items, index, edits, seq: (prev?.seq ?? 0) + 1 }))
  }

  function priceStep(current: PriceChain, seller: NonNullable<typeof pricing>): ReactNode {
    const { items, index, edits } = current
    const target = items[index]
    if (target === undefined) return null
    const edit = edits.get(index)

    /** 값을 쓰고 자리를 옮긴다. 빈 칸이나 0 은 아무것도 안 쓴다. 0메소는 매긴 것이 아니다 */
    function move(to: number, next: string, share?: ShareValue, fees?: FeesValue): void {
      const nextEdits = new Map(edits)
      const meso = next === '' ? 0 : mesoValueOf(next)
      if (meso === 0) {
        openPriceStep(items, to, nextEdits)
        return
      }
      const split = share ?? seller.defaultShare
      const priced = applyPrice(target, enteredPriceFields(meso, split, fees))
      nextEdits.set(index, { meso, share: split, fees })
      openPriceStep(replaceAt(items, index, priced), to, nextEdits)
    }

    const request = dropPriceCardRequest({
      // 고르는 중인 드롭이라 가격 입력 목록의 줄이 아직 없다. 그 줄과 같은 모양을 만들어 같은 카드를 세운다.
      target: {
        ocid: seller.ocid,
        bossKey,
        bossName,
        difficulty: shownDifficulty,
        periodKey,
        drop: target,
        defaultShare: seller.defaultShare,
      },
      characterName: seller.characterName,
      edit,
      gradeContext: seller.gradeContext,
      labels: chainConfirmLabels(items, index, edits, (drop) => drop.priceState === 'entered'),
      onExclude: () => {
        const excluded = applyPrice(target, EXCLUDED_PRICE_FIELDS)
        const nextEdits = new Map(edits)
        nextEdits.delete(index)
        openPriceStep(replaceAt(items, index, excluded), index + 1, nextEdits)
      },
      prev: index > 0 ? { label: `이전(${index}/${items.length})`, onPress: (next, share, fees) => move(index - 1, next, share, fees) } : undefined,
      onConfirm: (next, share, fees) => move(index + 1, next, share, fees),
    })
    return <PriceEntryStep key={current.seq} request={request} />
  }

  // 단계마다 Esc · 창 밖 누르기가 한 칸 물러난다. 가격과 상자에서 누르면 고르기로, 고르기에서 누르면 저장하지 않고 닫는다.
  // 저장의 답을 기다리는 동안은 닫히지 않는다.
  const back =
    chain !== null ? () => setChain(null) : activeBox !== null ? () => setActiveBox(null) : waiting !== null ? () => undefined : onClose

  if (chain !== null && pricing !== undefined) {
    return (
      <ModalFrame width={480} labelledBy={titleId} onClose={back} className={`${FRAME} gap-4 rounded-[28px] p-[22px]`}>
        <div className="flex items-center gap-2.5">
          <h2 id={titleId} className="min-w-0 flex-1 truncate text-lg font-bold text-text">
            아이템 가격 입력
          </h2>
          <IconButton label="닫기" icon="x" onClick={back} />
        </div>
        {priceStep(chain, pricing)}
      </ModalFrame>
    )
  }

  if (activeBox !== null) {
    return (
      <ModalFrame width={480} labelledBy={titleId} onClose={back} className={`${FRAME} gap-4 rounded-[28px] p-[22px]`}>
        <BoxPickStep
          titleId={titleId}
          boxKey={activeBox.key}
          boxName={activeBox.name}
          pick={boxPick}
          onPick={setBoxPick}
          onBack={() => setActiveBox(null)}
          // 서버 답을 기다리는 동안에는 상자 단계에서도 닫지 않는다. 닫으면 늦게 끝난 저장이 그사이 연 다른 줄의 창을 닫는다.
          onClose={waiting !== null ? () => undefined : onClose}
          onConfirm={(itemKey, ringLevel) => recordBoxResult(activeBox, activeBox.category, itemKey, ringLevel)}
        />
      </ModalFrame>
    )
  }

  return (
    <>
      <ModalFrame width={480} labelledBy={titleId} onClose={back} className={`${FRAME} gap-4 rounded-[28px] p-[22px]`}>
        <div className="flex items-center gap-2.5">
          <h2 id={titleId} className="min-w-0 flex-1 truncate text-lg font-bold text-text">
            {bossName}
          </h2>
          {/* 켜면 연출이 나온다. 앱과 같이 긍정형 이름이라 저장된 값을 뒤집지 않고 그린다 */}
          <button
            type="button"
            role="switch"
            aria-checked={effectEnabled}
            onClick={() => void setEffectEnabled(!effectEnabled)}
            className="flex shrink-0 items-center gap-1.5 text-xs text-text-muted"
          >
            드롭 연출
            <Switch on={effectEnabled} />
          </button>
          <IconButton label="닫기" icon="x" disabled={waiting !== null} onClick={onClose} />
        </div>
        {/* 고르는 동안 무슨 난이도를 고르는지가 늘 보인다. 완료한 줄은 그 난이도로 굳어 배지만 선다 */}
        <div className="flex min-h-5 items-center gap-2">
          <p className="min-w-0 flex-1 text-xs text-text-muted">획득한 아이템을 선택하세요</p>
          {isComplete ? (
            <DifficultyBadge difficulty={difficulty} size="card" />
          ) : (
            <DifficultyExpander label={bossName} difficulties={dropDifficultyOptionsOf(bossKey, difficulty)} value={shownDifficulty} onChange={selectDifficulty} />
          )}
        </div>

        {tiles.isEmpty ? (
          <div className="min-h-0 flex-1">
            <EmptyState icon={PackageOpen} title="이 보스의 드롭 데이터가 아직 없습니다" description="드롭 목록이 준비되면 여기에서 바로 입력할 수 있습니다" />
          </div>
        ) : (
          // 타일이 많으면 이 칸만 굴린다. 저장 줄이 내용 끝에 실리면 다 고르고 저장하러 또 내려가야 한다.
          <div className="-mx-[22px] flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-[22px]">
            {tiles.categories.map(({ category, candidates }) => (
              <TileSection key={category} icon={CATEGORY_META[category].icon} label={CATEGORY_META[category].label}>
                <div className="flex flex-wrap gap-[3px] rounded-[14px] bg-field p-[5px]">
                  {candidates.map((candidate) => (
                    <DropTile key={candidate.key} candidate={candidate} selected={selected} showPrice={pricing !== undefined} onPress={() => tapTile(candidate)} />
                  ))}
                </div>
              </TileSection>
            ))}
            {tiles.fixedGroups.length === 0 ? null : (
              <TileSection icon={Pin} label="고정">
                <FixedDrops groups={tiles.fixedGroups} />
              </TileSection>
            )}
          </div>
        )}

        <div className="flex flex-col gap-4">
          {/* 기록 직후 값을 매길지 묻는다. 막지 않고, 고른 것이 있는 한 선다. 치우면 남은 미입력 건으로 돌아갈 길이 창 안에 없어진다 */}
          {prompt === null ? null : (
            <div className="flex items-center gap-1.5 rounded-[14px] bg-field px-2.5 py-1.5">
              <div className="flex min-w-0 flex-1 flex-col text-xs">
                <p className="truncate font-bold text-text">{prompt.title}</p>
                {prompt.detail === '' ? null : <p className="truncate text-text-muted">{prompt.detail}</p>}
              </div>
              {/* 다 정했으면 여는 차례가 고른 것 전체다. 남은 것이 없으니 고치러 들어간다 */}
              <button
                type="button"
                onClick={() => openPriceStep(unpriced.length > 0 ? unpriced : selected, 0)}
                className="shrink-0 rounded-full bg-accent px-2.5 py-[5px] text-xs font-semibold text-on-accent hover:brightness-95"
              >
                {unpriced.length > 0 ? '가격 입력' : '가격 수정'}
              </button>
            </div>
          )}
          {/* 창은 서버가 받은 뒤에 닫는다 */}
          <Button variant="primary" busy={waiting !== null} onClick={() => void run(() => onSave(selected))} className="w-full">
            {`추가 완료${selected.length > 0 ? ` · ${selected.length}개` : ''}`}
          </Button>
        </div>
      </ModalFrame>
      {effect !== null ? <DropEffectOverlay itemKey={effect} onClose={() => setEffect(null)} /> : null}
    </>
  )
}

function TileSection({ icon: Icon, label, children }: { readonly icon: LucideIcon; readonly label: string; readonly children: ReactNode }) {
  return (
    <section aria-label={label} className="flex flex-col gap-1.5">
      <div className="flex items-center gap-1.5">
        <span className="flex size-6 items-center justify-center rounded-lg bg-accent-soft text-accent-ink">
          <Icon size={14} strokeWidth={2} aria-hidden="true" />
        </span>
        <span className="text-xs font-bold text-text-muted">{label}</span>
      </div>
      {children}
    </section>
  )
}

/** 아이템 그림 36. 반지 상자에서 나온 반지는 레벨을 그림 위쪽에 단다. 아래쪽은 금액 알약이 덮는다 */
function ItemThumb({ itemKey, level }: { readonly itemKey: string | null; readonly level?: number }) {
  const icon = dropItemIconOf(itemKey)
  return (
    <span className="relative size-9 shrink-0">
      {icon === null ? <span className="block size-9 rounded-lg bg-hover" /> : <img src={imageSrc(icon)} alt="" className="size-9 object-contain" />}
      {level === undefined ? null : (
        <span className="absolute -top-1 -right-1 rounded-full bg-accent px-1 py-px text-9 leading-none font-bold text-on-accent">lv{level}</span>
      )}
    </span>
  )
}

/**
 * 타일 하나. 상자 타일은 결과를 고르기 전까지 물음표가 붙고, 고르면 그 결과의 그림과 이름이 선다.
 *
 * 값을 매긴 것은 그림 아래 알약에 **내 몫**(`dropPayoutMeso`)을 적고, 기록 안함은 그 결정을 적는다. 판매 총액을 적으면 같은 드롭이 보스
 * 줄의 금액과 다른 수를 말한다. 기록 안함은 강조색을 쓰지 않는다. 둘 다 강조색이면 다크에서 두 알약이 같은 얼굴이 된다.
 */
function DropTile({
  candidate,
  selected,
  showPrice,
  onPress,
}: {
  readonly candidate: DropCandidate
  readonly selected: readonly RecordedDrop[]
  readonly showPrice: boolean
  readonly onPress: () => void
}) {
  const box = isBoxItem(candidate.key)
  const boxDrop = box ? findBoxDrop(selected, candidate.key) : undefined
  const drop = box ? boxDrop : findNormalDrop(selected, candidate.key)
  const on = drop !== undefined
  const name = boxDrop === undefined ? candidate.name : dropItemNameOf(boxDrop.itemKey, boxDrop.itemName)
  const priced = showPrice ? drop?.priceState : undefined
  return (
    <button
      type="button"
      aria-label={name}
      aria-pressed={on}
      onClick={onPress}
      className={`flex w-[72px] flex-col items-center gap-[3px] rounded-[10px] px-1.5 pt-[13px] pb-1.5 ${on ? PICKED_TILE : 'bg-panel hover:bg-hover'}`}
    >
      <span className="relative flex flex-col items-center">
        <ItemThumb itemKey={boxDrop?.itemKey ?? candidate.key} level={boxDrop?.ringLevel} />
        {box && boxDrop === undefined ? (
          <span data-testid={`drop-tile-box-mark-${candidate.key}`} className="absolute top-[25px] left-[25px] flex size-4 items-center justify-center rounded-full bg-accent-soft text-accent-ink">
            <QuestionMarkGlyph size={8} />
          </span>
        ) : null}
        {priced === undefined || drop === undefined ? null : (
          <span
            role="img"
            aria-label={priced === 'entered' ? '가격 입력됨' : '기록 안함'}
            className={`absolute -bottom-1.5 left-1/2 flex h-[15px] max-w-[68px] -translate-x-1/2 items-center rounded-full px-1.5 text-9 leading-none font-bold whitespace-nowrap ${
              priced === 'entered' ? 'bg-accent text-on-accent tabular-nums' : 'bg-hover text-text-muted'
            }`}
          >
            <span className="truncate">{priced === 'entered' ? formatMesoCompact(dropPayoutMeso(drop)) : '기록 안함'}</span>
          </span>
        )}
      </span>
      <span className="flex h-[26px] w-full items-center justify-center">
        <span className={`line-clamp-2 text-center text-10 leading-tight text-text ${on ? 'font-bold' : ''}`}>{name}</span>
      </span>
    </button>
  )
}

/** 고정 보상 하나. 그림 아래 가운데에 수량을 단다. 읽기 전용이라 버튼이 아니다 */
function FixedDropIcon({ icon }: { readonly icon: FixedDropIconSpec }) {
  const ref = icon.imageKey !== null ? appImage(icon.imageKey) : dropItemIconOf(icon.itemKey)
  const name = dropItemNameOf(icon.itemKey, icon.itemKey)
  return (
    <span className="relative size-8 shrink-0">
      {ref === null ? <span role="img" aria-label={name} className="block size-8 rounded-md bg-hover" /> : <img src={imageSrc(ref)} alt={name} className="size-8 object-contain" />}
      <span className="absolute top-[25px] left-1/2 -translate-x-1/2 rounded-full bg-accent px-1 py-px text-9 leading-none font-bold whitespace-nowrap text-on-accent tabular-nums">
        {icon.count}개
      </span>
    </span>
  )
}

/**
 * 고정 보상. 값이 난이도마다 달라 난이도마다 칸이 서고, 배지는 칸 왼쪽 위에 얹혀 자리를 먹지 않는다. 하나면 한 열, 둘 · 넷이면 두 열,
 * 셋이면 두 열에 마지막이 한 줄을 다 쓴다. 앱과 같다.
 */
function FixedDrops({ groups }: { readonly groups: readonly FixedDropGroup[] }) {
  return (
    <div className="flex flex-wrap rounded-[14px] bg-field p-px">
      {groups.map((group, index) => (
        <div key={group.difficulty} className={`p-0.5 ${groups.length === 1 || (groups.length === 3 && index === 2) ? 'w-full' : 'w-1/2'}`}>
          <div className="relative flex flex-wrap items-center justify-center gap-x-1.5 gap-y-2.5 rounded-[10px] bg-panel px-1.5 py-[13px]">
            <span className="absolute top-2 left-2">
              <DifficultyBadge difficulty={group.difficulty} size="card" />
            </span>
            {group.items.flatMap((item) =>
              getFixedDropIcons(item).map((icon, at) => <FixedDropIcon key={`${item.key}-${icon.imageKey ?? 'item'}-${at}`} icon={icon} />),
            )}
          </div>
        </div>
      ))}
    </div>
  )
}

/**
 * 상자 결과 고르기. 반지 상자는 반지와 등급 두 축이고 칠흑 장신구 상자는 장신구 하나다. 확률로 미리 고르지 않는다. 결과가 든 상자는 타일을
 * 다시 눌러 빼므로 이 단계는 늘 새로 고른다.
 */
function BoxPickStep({
  titleId,
  boxKey,
  boxName,
  pick,
  onPick,
  onBack,
  onClose,
  onConfirm,
}: {
  readonly titleId: string
  readonly boxKey: string
  readonly boxName: string
  readonly pick: BoxPick
  readonly onPick: (pick: BoxPick) => void
  readonly onBack: () => void
  readonly onClose: () => void
  readonly onConfirm: (itemKey: string, ringLevel?: number) => void
}) {
  const ring = getRingBoxContents(boxKey)
  const entries = ring?.rings ?? getAccessoryBoxContents(boxKey) ?? []
  const { canConfirm, needsLevel, levelDisabled } = boxPickStatus(boxKey, pick)
  return (
    <>
      <div className="flex items-center gap-1.5">
        <ModalBackButton onClick={onBack} />
        <h2 id={titleId} className="min-w-0 flex-1 truncate text-lg font-bold text-text">
          {boxName}
        </h2>
        <IconButton label="닫기" icon="x" onClick={onClose} />
      </div>
      <div className="-mx-[22px] flex min-h-0 flex-col gap-4 overflow-y-auto px-[22px]">
        <section aria-label={ring !== null ? '반지' : '장신구'} className="flex flex-col gap-1.5">
          <span className="text-xs font-bold text-text-muted">{ring !== null ? '반지' : '장신구'}</span>
          <div className="flex flex-wrap rounded-[14px] bg-field p-[3px]">
            {entries.map((entry) => {
              const on = pick.item === entry.key
              return (
                <div key={entry.key} className="w-1/4 p-0.5">
                  <button
                    type="button"
                    aria-label={entry.name}
                    aria-pressed={on}
                    onClick={() => onPick({ ...pick, item: entry.key })}
                    className={`flex w-full flex-col items-center gap-[3px] rounded-[10px] px-[3px] pt-2.5 pb-1.5 ${on ? PICKED_TILE : 'bg-panel hover:bg-hover'}`}
                  >
                    <ItemThumb itemKey={entry.key} />
                    <span className="flex h-[26px] w-full items-center justify-center">
                      <span className={`line-clamp-2 text-center text-10 leading-tight text-text ${on ? 'font-bold' : ''}`}>{entry.name}</span>
                    </span>
                  </button>
                </div>
              )
            })}
          </div>
        </section>
        {/* 등급은 늘 보이되 연마석처럼 레벨이 없는 결과를 고르면 꺼진다. 고르기 전에는 아무것도 골라져 있지 않아야 해서 세그먼트를 안 쓴다 */}
        {ring === null ? null : (
          <section aria-label="등급" className="flex flex-col gap-1.5">
            <span className="text-xs font-bold text-text-muted">등급</span>
            <div aria-disabled={levelDisabled} className={`flex rounded-[14px] bg-field p-[3px] ${levelDisabled ? 'opacity-40' : ''}`}>
              {ring.levels.map((level) => {
                const on = !levelDisabled && pick.level === level
                return (
                  <div key={level} className="flex-1 p-0.5">
                    <button
                      type="button"
                      aria-label={`${level}레벨`}
                      aria-pressed={on}
                      disabled={levelDisabled}
                      onClick={() => onPick({ ...pick, level })}
                      className={`h-[33px] w-full rounded-[10px] text-sm text-text ${on ? `${PICKED_TILE} font-bold` : 'bg-panel enabled:hover:bg-hover'}`}
                    >
                      {level}레벨
                    </button>
                  </div>
                )
              })}
            </div>
          </section>
        )}
      </div>
      <span aria-hidden="true" className="min-h-[17px] flex-1" />
      <Button
        variant="primary"
        disabled={!canConfirm}
        onClick={() => {
          if (pick.item !== null) onConfirm(pick.item, needsLevel ? (pick.level ?? undefined) : undefined)
        }}
        className="w-full"
      >
        이 결과로 기록
      </Button>
    </>
  )
}
