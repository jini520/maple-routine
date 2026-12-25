'use client'

import {
  applyBossTrackingDraft,
  changedBossManageDraft,
  EMPTY_BOSS_MANAGE_DRAFT,
  hasBossManageChanges,
  storedPartySetting,
  trackedBossDifficulty,
  withBossPartyDraft,
  withBossTrackingDraft,
  withoutSavedBossManageDraft,
  type BossManageDraft,
} from '@maple-routine/core/features/boss-scheduler/manage-draft'
import {
  bossManageSections,
  countsTowardWeeklyLimit,
  registeredBossDifficulties,
  toggledBossTracking,
} from '@maple-routine/core/features/boss-scheduler/manage-list'
import { partySizeKey, type BossSchedulerStore } from '@maple-routine/core/features/boss-scheduler/store'
import type { BossCharacterView } from '@maple-routine/core/features/boss-scheduler/views'
import { useGameTable } from '@maple-routine/core/features/game-data/sync'
import type { LoadedFeeContext } from '@maple-routine/core/features/mvp-grade/fee-context'
import { autoFeeFrom } from '@maple-routine/core/features/mvp-grade/store'
import { useToastStore } from '@maple-routine/core/features/toast/store'
import { useTutorialPage } from '@maple-routine/core/features/tutorial/use-tutorial-page'
import { countManualWeeklyBosses, WEEKLY_BOSS_CLEAR_LIMIT } from '@maple-routine/core/lib/boss/boss-matching'
import { currentCrystalPriceMeso } from '@maple-routine/core/lib/boss/boss-crystal-prices'
import { activeDifficultiesNow, bossCycleOf, getMaxPartySize, type BossEntry } from '@maple-routine/core/lib/boss/bosses'
import { partySizeForShares, type PartyShares } from '@maple-routine/core/lib/boss/party-shares'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'
import type { BossPartyShareColumns } from '@maple-routine/core/storage/boss-party-settings'
import type { TrackingMode } from '@maple-routine/core/storage/tracking-mode'
import type { BossCycle, BossDifficulty } from '@maple-routine/core/types'
import { useId, useState, type ReactNode } from 'react'

import { Button } from '../atoms/Button'
import { IconButton } from '../atoms/IconButton'
import { Switch } from '../atoms/Switch'
import { BossManageRow } from '../molecules/BossManageRow'
import { ModalFrame } from './ModalFrame'
import { NoticeModal } from './NoticeModal'
import { PartySizeModal } from './PartySizeModal'
import { useNowMs } from '../../lib/use-now'
import { useFrame } from '../../frame/use-frame'
import { CharacterCardHead, CharacterUnavailableNotice, type CharacterCardHeadView } from './ScheduleCard'

/** 결정석 가격 · 이번 주 등급을 다시 셀 간격. 창을 연 채 날이 바뀌어도 따라온다 */
const NOW_TICK_MS = 60_000

/** 관리 창의 보스 줄 하나 */
export interface BossManageRowView {
  readonly key: string
  readonly name: string
  readonly portraitAssetId: string | null
  /** 수동 모드의 추적. 자동 모드는 `undefined` 다 */
  readonly tracked?: boolean
  /** 주간 12개를 다 고른 뒤의 꺼진 주간 줄 */
  readonly dimmed: boolean
  readonly difficulty: BossDifficulty | null
  readonly difficulties: readonly BossDifficulty[]
  readonly party: { readonly partySize: number; readonly crystal: PartyShares }
}

export interface BossManageSectionView {
  readonly cycle: BossCycle
  readonly label: string
  /** 묶음 제목 끝의 배지. 수동 모드 `주간` 의 고른 수(`12/12`)다 */
  readonly count: string | null
  readonly rows: readonly BossManageRowView[]
}

/** 대상 줄과 목록의 값. 창과 페이지가 같은 부품으로 그린다 */
export interface BossManageContentView {
  readonly head: CharacterCardHeadView | null
  /** 자동 모드의 `모든 보스 보기`. 수동 모드는 `null` 이다 */
  readonly showAll: { readonly on: boolean; readonly onToggle: () => void } | null
  readonly sections: readonly BossManageSectionView[]
  /** 튜토리얼이 가리키는 보스 줄의 열쇠 */
  readonly guideKey?: string | null
  /** 목록 대신 설 안내. 캐릭터를 조회할 수 없을 때다 */
  readonly notice?: ReactNode
  readonly onToggle: (key: string) => void
  readonly onSelectDifficulty: (key: string, difficulty: BossDifficulty) => void
  readonly onEditParty: (key: string) => void
}

/**
 * 보스 관리의 대상 줄과 목록. 대상 캐릭터(자동 모드는 오른쪽에 `모든 보스 보기`)와 `월간` 위 `주간` 의 보스 줄 두 열(좁은 폭은 한 열)이다. 창과 페이지가 같은
 * 부품을 써서 같은 목록이 두 곳에서 다르게 보이지 않는다. 부모의 세로 간격(`gap-4`) 안에 놓는다.
 *
 * @example <BossManageContent {...manage.content} />
 */
export function BossManageContent({ head, showAll, sections, guideKey, notice, onToggle, onSelectDifficulty, onEditParty }: BossManageContentView) {
  // 좁은 폭은 판 폭이 358 이라 보스 줄 두 열이 들지 않는다.
  const oneColumn = useFrame() === 'phone'
  return (
    <>
      <div className="flex min-h-11 items-center gap-2.5">
        <div className="min-w-0 flex-1">{head === null ? null : <CharacterCardHead {...head} />}</div>
        {showAll === null ? null : (
          // 글자가 스위치 안이라 글자를 눌러도 켜고 꺼진다. 끄면 무엇이 걸러지는지 설명을 함께 적는다.
          <button type="button" role="switch" aria-checked={showAll.on} onClick={showAll.onToggle} className="flex shrink-0 items-center gap-2.5 text-right">
            <span className="flex flex-col items-end gap-0.5">
              <span className="text-xs font-bold text-text">모든 보스 보기</span>
              <span className="text-11 text-text-muted">끄면 스케줄러에 등록한 보스만 보여요</span>
            </span>
            <Switch on={showAll.on} size="md" />
          </button>
        )}
      </div>
      {notice === undefined ? (
        <div className="flex flex-col gap-4">
          {sections.map((section) => (
            <section key={section.cycle} className="flex flex-col gap-2">
              <h3 className="flex min-h-5 items-center justify-between">
                <span className="text-xs text-text">{section.label}</span>
                {section.count === null ? null : (
                  <span className="rounded-full bg-accent-soft px-1.5 py-0.5 text-chip font-bold text-accent-ink tabular-nums">{section.count}</span>
                )}
              </h3>
              <div className={`grid gap-x-4 gap-y-2 ${oneColumn ? 'grid-cols-1' : 'grid-cols-2'}`}>
                {section.rows.map((row) => (
                  <BossManageRow
                    key={row.key}
                    name={row.name}
                    portraitAssetId={row.portraitAssetId}
                    tracked={row.tracked}
                    dimmed={row.dimmed}
                    difficulty={row.difficulty}
                    difficulties={row.difficulties}
                    party={row.party}
                    onToggle={() => onToggle(row.key)}
                    onSelectDifficulty={(difficulty) => onSelectDifficulty(row.key, difficulty)}
                    onEditParty={() => onEditParty(row.key)}
                    guided={row.key === guideKey}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        notice
      )}
    </>
  )
}

/**
 * 보스 관리 창의 모양. 720 창에 제목 · 닫기, 대상 줄과 목록(`BossManageContent`), 바닥의 `저장` 이다.
 *
 * @example <BossManageWindow {...manage.content} canSave={manage.dirty} saving={manage.saving} onSave={save} onClose={close} />
 */
export function BossManageWindow({
  canSave,
  saving,
  onSave,
  onClose,
  ...content
}: BossManageContentView & {
  readonly canSave: boolean
  readonly saving: boolean
  readonly onSave: () => void
  readonly onClose: () => void
}) {
  const titleId = useId()
  return (
    <ModalFrame width={720} labelledBy={titleId} onClose={onClose} className="max-h-[82dvh] overflow-hidden rounded-[28px]" guided>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-[22px] pt-[22px] pb-1">
        <div className="flex items-center gap-2.5">
          <h2 id={titleId} className="min-w-0 flex-1 truncate text-lg font-bold text-text">
            보스 관리
          </h2>
          <IconButton label="닫기" icon="x" onClick={onClose} />
        </div>
        <BossManageContent {...content} />
      </div>
      <div className="flex shrink-0 px-[22px] pt-4 pb-[22px]">
        <Button variant="primary" disabled={!canSave} busy={saving} onClick={onSave} className="w-full" guide="boss-manage-save">
          저장
        </Button>
      </div>
    </ModalFrame>
  )
}

/**
 * 바꾼 것을 저장하지 않고 떠나려 할 때의 확인 창. 앱과 같은 문구이고 아이콘이 없다. 창을 닫을 때와 페이지에서 캐릭터를 바꾸거나 떠날 때 쓴다.
 *
 * @example {confirming ? <UnsavedBossManageNotice saving={manage.saving} onSave={saveAndClose} onDiscard={close} onCancel={stay} /> : null}
 */
export function UnsavedBossManageNotice({
  saving,
  onSave,
  onDiscard,
  onCancel,
}: {
  readonly saving: boolean
  readonly onSave: () => void
  readonly onDiscard: () => void
  readonly onCancel: () => void
}) {
  return (
    <NoticeModal
      title="저장하지 않은 변경이 있어요"
      description="바꾼 내용을 저장할까요?"
      action={{ label: '저장', busy: saving, onClick: onSave }}
      secondary={{ label: '버리기', danger: true, onClick: onDiscard }}
      onClose={onCancel}
    />
  )
}

/** 창과 페이지가 그리고 저장하는 값. 배선이 스토어 · 쿼리에서 읽어 넘긴다 */
export interface BossManageSource
  extends Pick<BossSchedulerStore, 'partySizes' | 'partyShares' | 'manualTrackedByOcid' | 'saveBossManageDraft'> {
  /** 스케줄러가 받은 캐릭터 */
  readonly characters: readonly BossCharacterView[]
  /** 스케줄 관리 방법 */
  readonly mode: TrackingMode
  /** 결정석 수수료를 정하는 MVP 등급. 아직 모르면 `null` 이다 */
  readonly gradeContext: LoadedFeeContext | null
}

/** 주인이 있는 초안. 받기가 캐릭터를 바꾸거나 페이지에서 다른 캐릭터를 골라도 앞 캐릭터의 초안이 얹히지 않게 주인을 든다 */
type OwnedDraft = BossManageDraft & { readonly ocid: string }

/** 주인이 있는 보기 상태. 초안과 같은 까닭으로 주인을 든다 */
interface OwnedView {
  readonly ocid: string
  readonly showAllBosses: boolean
  /** 자동 모드에서 줄마다 어느 난이도의 파티를 고치는지. 추적이 아니라 저장하지 않는다 */
  readonly autoDifficulty: Readonly<Record<string, BossDifficulty>>
}

/** 창 · 페이지가 그리는 초안과 저장 */
export interface BossManage {
  readonly content: BossManageContentView
  /** 저장하지 않은 것이 있는지 */
  readonly dirty: boolean
  readonly saving: boolean
  /** 바꾼 것을 한 번에 저장한다. 실패하면 쓰지 못한 것만 초안에 남고 `false` 다 */
  readonly save: () => Promise<boolean>
  /** 초안을 버린다. 페이지에서 버리고 다른 캐릭터로 갔다가 돌아와도 버린 것이 다시 얹히지 않는다 */
  readonly discard: () => void
  /** 목록 위에 띄우는 파티 인원 창 */
  readonly overlay: ReactNode
}

/**
 * 보스 관리의 초안과 저장. 앱의 보스 관리 화면과 같은 초안 · 저장이고 창과 페이지가 함께 쓴다.
 *
 * 수동 모드는 줄을 눌러 추적을 켜고 끄고, 켠 줄의 난이도와 파티를 고친다. 자동 모드는 추적 없이 파티만 정한다. 바꾼 것은 초안에 들고
 * `저장` 이 한 번에 저장한다. 누를 때마다 저장하면 그만큼 서버 동기화가 깨어난다.
 *
 * @example const manage = useBossManage(ocid, source)
 */
export function useBossManage(ocid: string, source: BossManageSource): BossManage {
  // 보스 표가 서버 응답으로 덮이면 목록을 다시 만든다.
  useGameTable('bosses')
  const { characters, mode, gradeContext, partySizes, partyShares, manualTrackedByOcid, saveBossManageDraft } = source
  const nowMs = useNowMs(NOW_TICK_MS)
  const [draft, setDraft] = useState<OwnedDraft>({ ocid, ...EMPTY_BOSS_MANAGE_DRAFT })
  const [view, setView] = useState<OwnedView>({ ocid, showAllBosses: false, autoDifficulty: {} })
  const [partyFor, setPartyFor] = useState<{ readonly entry: BossEntry; readonly difficulty: BossDifficulty } | null>(null)
  const [saving, setSaving] = useState(false)

  const freshView: OwnedView = { ocid, showAllBosses: false, autoDifficulty: {} }
  const { showAllBosses, autoDifficulty } = view.ocid === ocid ? view : freshView
  const updateView = (change: (own: OwnedView) => OwnedView) => setView((current) => change(current.ocid === ocid ? current : freshView))

  const character = characters.find((candidate) => candidate.ocid === ocid) ?? null
  const stored = { items: manualTrackedByOcid[ocid] ?? [], partySizes, partyShares }
  const ownDraft: BossManageDraft = draft.ocid === ocid ? draft : EMPTY_BOSS_MANAGE_DRAFT
  const changes = changedBossManageDraft(ownDraft, stored)
  const dirty = hasBossManageChanges(changes)
  // 저장된 목록에 초안을 얹어 그린다. 저장 함수가 같은 함수로 얹어 쓴다.
  const trackedItems = applyBossTrackingDraft(stored.items, ownDraft.tracking)
  // 저장하지 않은 초안까지 센다. 저장된 목록으로 세면 13개를 고른 뒤에야 막힌다.
  const trackedCount = countManualWeeklyBosses(trackedItems)
  const registered = character === null ? new Map<string, BossDifficulty>() : registeredBossDifficulties(character)
  const unavailable = character?.error?.kind === 'characterUnavailable'

  const trackedOf = (bossKey: string) => trackedBossDifficulty(trackedItems, bossKey)
  const partySettingOf = (key: string): { partySize: number; shares: BossPartyShareColumns } => ownDraft.party[key] ?? storedPartySetting(stored, key)

  /** 고르개 · 파티 요약이 서는 난이도. 수동은 추적 난이도, 자동은 고친 난이도 → 등록 난이도 → 표의 첫 난이도다 */
  function activeDifficultyOf(entry: BossEntry, difficulties: readonly BossDifficulty[]): BossDifficulty | null {
    if (mode === 'manual') return trackedOf(entry.key)
    return autoDifficulty[entry.key] ?? registered.get(entry.key) ?? difficulties[0] ?? null
  }

  const sections: BossManageSectionView[] =
    character === null || unavailable
      ? []
      : bossManageSections(character, { mode, showAllBosses }).map((section) => ({
          cycle: section.cycle,
          label: section.cycle === 'weekly' ? '주간' : '월간',
          count: mode === 'manual' && section.cycle === 'weekly' ? `${trackedCount}/${WEEKLY_BOSS_CLEAR_LIMIT}` : null,
          rows: section.entries.map((entry) => {
            const difficulties = activeDifficultiesNow(entry.key)
            const difficulty = activeDifficultyOf(entry, difficulties)
            const tracked = mode === 'manual' ? difficulty !== null : undefined
            const setting = difficulty === null ? storedPartySetting(stored, '') : partySettingOf(partySizeKey(ocid, entry.key, difficulty))
            return {
              key: entry.key,
              name: entry.name,
              portraitAssetId: entry.portraitAssetId,
              tracked,
              dimmed: tracked === false && trackedCount >= WEEKLY_BOSS_CLEAR_LIMIT && countsTowardWeeklyLimit(entry.key),
              difficulty,
              difficulties,
              party: {
                partySize: setting.partySize,
                crystal: {
                  myShare: setting.shares.crystalMyShare,
                  sharesTotal: setting.shares.crystalSharesTotal,
                  splitFeePercent: setting.shares.splitFeePercent,
                  excluded: setting.shares.crystalExcluded === true,
                },
              },
            }
          }),
        }))
  // 튜토리얼이 가리킬 줄은 파티 요약이 선 첫 줄이다. 난이도가 둘 이상이어야 난이도를 바꾸라는 설명이 맞아 그런 줄을 먼저 고른다.
  const partyRows = sections.flatMap((section) => section.rows).filter((row) => row.difficulty !== null)
  const guideKey = (partyRows.find((row) => row.difficulties.length > 1) ?? partyRows[0])?.key ?? null
  useTutorialPage('boss-manage', { visible: true, ready: guideKey !== null })

  const entries = character === null ? [] : bossManageSections(character, { mode, showAllBosses: true }).flatMap((section) => section.entries)
  const entryOf = (key: string) => entries.find((entry) => entry.key === key) ?? null

  function setTracking(bossKey: string, difficulty: BossDifficulty | null): void {
    setDraft((current) => withBossTrackingDraft(current.ocid === ocid ? current : { ocid, ...EMPTY_BOSS_MANAGE_DRAFT }, stored.items, bossKey, difficulty))
  }

  function toggle(bossKey: string): void {
    const next = toggledBossTracking({
      bossKey,
      tracked: trackedOf(bossKey),
      stored: trackedBossDifficulty(stored.items, bossKey),
      registered: registered.get(bossKey) ?? null,
      difficulties: activeDifficultiesNow(bossKey),
      trackedCount,
    })
    if (next.kind === 'limit') useToastStore.getState().showInfo(`주간 ${WEEKLY_BOSS_CLEAR_LIMIT}개를 모두 선택했어요`)
    if (next.kind === 'set') setTracking(bossKey, next.difficulty)
  }

  function selectDifficulty(bossKey: string, difficulty: BossDifficulty): void {
    if (mode === 'manual') setTracking(bossKey, difficulty)
    else updateView((own) => ({ ...own, autoDifficulty: { ...own.autoDifficulty, [bossKey]: difficulty } }))
  }

  function editParty(bossKey: string): void {
    const entry = entryOf(bossKey)
    const difficulty = entry === null ? null : activeDifficultyOf(entry, activeDifficultiesNow(entry.key))
    if (entry !== null && difficulty !== null) setPartyFor({ entry, difficulty })
  }

  /** `적용` 을 누른 자리. 저장하지 않고 초안에 넣는다. 저장은 바닥 `저장` 이 한다 */
  function applyParty(next: { partySize: number; shares: BossPartyShareColumns }): void {
    const target = partyFor
    setPartyFor(null)
    if (target === null) return
    const key = partySizeKey(ocid, target.entry.key, target.difficulty)
    const setting = {
      bossKey: target.entry.key,
      difficulty: target.difficulty,
      // 비율을 쓰면 두 쪽이라 2 다. 배지 · 필터가 그 수를 본다.
      partySize: partySizeForShares({ myShare: next.shares.crystalMyShare, sharesTotal: next.shares.crystalSharesTotal, splitFeePercent: null }, next.partySize),
      shares: next.shares,
    }
    setDraft((current) => withBossPartyDraft(current.ocid === ocid ? current : { ocid, ...EMPTY_BOSS_MANAGE_DRAFT }, stored, key, setting))
  }

  /** 바꾼 것을 한 번에 저장한다. 실패하면 쓰지 못한 것만 초안에 남는다 */
  async function save(): Promise<boolean> {
    if (!dirty) return true
    const saving = changes
    const dropSaved = (saved: BossManageDraft) =>
      setDraft((current) => (current.ocid === ocid ? { ocid, ...withoutSavedBossManageDraft(current, saved) } : current))
    setSaving(true)
    try {
      const result = await saveBossManageDraft(ocid, saving)
      switch (result.status) {
        case 'saved':
          dropSaved(saving)
          return true
        case 'limitReached':
          useToastStore.getState().showInfo(`주간 ${WEEKLY_BOSS_CLEAR_LIMIT}개를 모두 선택했어요`)
          return false
        case 'trackingFailed':
          useToastStore.getState().showError('추적 목록을 저장하지 못했습니다')
          return false
        case 'partyFailed':
          // 추적 목록과 앞의 파티 설정은 썼다. 다시 누르면 남은 것만 쓴다.
          dropSaved({ tracking: saving.tracking, party: Object.fromEntries(result.savedPartyKeys.map((key) => [key, saving.party[key]])) })
          useToastStore.getState().showError('파티원 수를 저장하지 못했습니다')
          return false
      }
    } finally {
      setSaving(false)
    }
  }

  const partySetting = partyFor === null ? null : partySettingOf(partySizeKey(ocid, partyFor.entry.key, partyFor.difficulty))

  return {
    content: {
      head:
        character === null
          ? null
          : {
              name: character.characterName,
              level: character.level ?? null,
              imageUrl: character.imageUrl ?? null,
              worldKey: character.worldKey ?? null,
              unavailable,
            },
      showAll: mode === 'auto' && !unavailable ? { on: showAllBosses, onToggle: () => updateView((own) => ({ ...own, showAllBosses: !own.showAllBosses })) } : null,
      sections,
      guideKey,
      notice: unavailable ? <CharacterUnavailableNotice /> : undefined,
      onToggle: toggle,
      onSelectDifficulty: selectDifficulty,
      onEditParty: editParty,
    },
    dirty,
    saving,
    save,
    discard: () => {
      setDraft({ ocid, ...EMPTY_BOSS_MANAGE_DRAFT })
      setView(freshView)
    },
    overlay:
      partyFor === null || partySetting === null ? null : (
        <PartySizeModal
          bossKey={partyFor.entry.key}
          bossName={partyFor.entry.name}
          difficulties={activeDifficultiesNow(partyFor.entry.key)}
          difficulty={partyFor.difficulty}
          partySize={partySetting.partySize}
          maxPartySize={getMaxPartySize(partyFor.entry.key, partyFor.difficulty)}
          shares={partySetting.shares}
          crystalPriceMeso={currentCrystalPriceMeso(partyFor.entry.key, partyFor.difficulty, bossCycleOf(partyFor.entry.key) ?? 'weekly', new Date(nowMs))}
          // 설정은 앞으로 적힐 기록의 약속이라 이번 주 등급을 보인다.
          autoFee={gradeContext === null ? null : autoFeeFrom(gradeContext, ocid, getCurrentKstDateKey(new Date(nowMs)))}
          onApply={applyParty}
          onClose={() => setPartyFor(null)}
        />
      ),
  }
}

/**
 * 보스 관리 창. 카드의 `보스 관리` 로 열리고 그 카드의 캐릭터를 다룬다. 창에는 캐릭터를 바꾸는 레일이 없다. 다른 캐릭터는 그 카드에서 연다.
 * 저장하면 닫히고, 바꾼 것이 있는 채로 닫으려 하면 저장할지 묻는다. 초안 · 저장은 보스 관리 페이지와 같은 `useBossManage` 다.
 *
 * 캐릭터 · 스케줄 관리 방법 · 추적 목록 · 파티 설정 · MVP 등급과 저장은 배선이 읽어 넘긴다.
 *
 * @example <BossManageModal ocid={ocid} source={source} onClose={close} />
 */
export function BossManageModal({
  ocid,
  source,
  onClose,
}: {
  readonly ocid: string
  readonly source: BossManageSource
  readonly onClose: () => void
}) {
  const manage = useBossManage(ocid, source)
  const [confirming, setConfirming] = useState(false)

  function requestClose(): void {
    if (manage.dirty) setConfirming(true)
    else onClose()
  }

  return (
    <>
      <BossManageWindow
        {...manage.content}
        canSave={manage.dirty}
        saving={manage.saving}
        onSave={() => void manage.save().then((saved) => saved && onClose())}
        onClose={requestClose}
      />
      {manage.overlay}
      {confirming ? (
        <UnsavedBossManageNotice
          saving={manage.saving}
          onSave={() =>
            void manage.save().then((saved) => {
              setConfirming(false)
              if (saved) onClose()
            })
          }
          onDiscard={onClose}
          onCancel={() => setConfirming(false)}
        />
      ) : null}
    </>
  )
}
