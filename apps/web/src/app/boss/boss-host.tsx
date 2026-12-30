'use client'

import { bossCardList, bossCardStatus, bossPartySize, type BossCardList } from '@maple-routine/core/features/boss-scheduler/boss-cards'
import { weeklyBossRingProgress, type DisplayedBoss } from '@maple-routine/core/features/boss-scheduler/displayed-bosses'
import { partySizeKey, useBossSchedulerStore } from '@maple-routine/core/features/boss-scheduler/store'
import { useBossSchedule } from '@maple-routine/core/features/boss-scheduler/use-boss-schedule'
import type { BossCharacterView } from '@maple-routine/core/features/boss-scheduler/views'
import { resolveSelectedCharacter } from '@maple-routine/core/features/character-selection/selected-character'
import { useCharacterSelectionStore } from '@maple-routine/core/features/character-selection/store'
import { useCharacterSelection } from '@maple-routine/core/features/character-selection/use-selection'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { autoFeeFrom, useMvpGradeContext } from '@maple-routine/core/features/mvp-grade/store'
import { useResetBoundaryTick } from '@maple-routine/core/features/query/reset-timer'
import { useRealtimeFetchedAt } from '@maple-routine/core/features/refresh/freshness'
import { useScheduleSyncErrorToast } from '@maple-routine/core/features/schedule-sync/use-sync-error-toast'
import { saveSettled } from '@maple-routine/core/features/manual-save/use-save-wait'
import { useTrackingModeStore } from '@maple-routine/core/features/tracking-mode/store'
import { currentCrystalPriceMeso } from '@maple-routine/core/lib/boss/boss-crystal-prices'
import type { MatchedBoss } from '@maple-routine/core/lib/boss/boss-matching'
import { activeDifficultiesNow, bossNameOf, getMaxPartySize } from '@maple-routine/core/lib/boss/bosses'
import { partySizeForShares } from '@maple-routine/core/lib/boss/party-shares'
import { formatFetchedAt } from '@maple-routine/core/lib/data-freshness'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'
import { orderByTracked } from '@maple-routine/core/lib/scheduler/tracked-order'
import type { BossPartyShareColumns } from '@maple-routine/core/storage/boss-party-settings'
import type { TrackingMode } from '@maple-routine/core/storage/tracking-mode'
import type { BossDifficulty } from '@maple-routine/core/types'
import { useCallback, useEffect, useRef, useState } from 'react'

import { PartySizeModal } from '../../components/organisms/PartySizeModal'
import { StatusStrips } from '../../components/organisms/StatusStrips'
import {
  BossSchedulerBody,
  type BossCardBodyView,
  type BossCardView,
  type BossRailView,
  type BossSchedulerState,
} from '../../components/templates/BossSchedulerBody'
import { useFrame } from '../../frame/use-frame'
import { scrollBackTo } from '../../navigation/back-closes-page'
import { useWebSession } from '../web-shell'
import { BossManageHost, BossManagePage } from './boss-manage-host'

const NO_SHARES: BossPartyShareColumns = { crystalMyShare: null, crystalSharesTotal: null, splitFeePercent: null }

/** 보스 줄의 key. 표에 없는 보스는 key 가 없어 API 원문으로 가른다 */
function bossRowKey(boss: MatchedBoss): string {
  return `${boss.bossKey ?? boss.apiName}-${boss.difficulty}`
}

/** 비었을 때의 안내. 앱과 같은 글이다. 수동 추적은 고르라고, 자동 추적은 게임에 등록하라고 한다 */
function emptyListBody(mode: TrackingMode): BossCardBodyView {
  if (mode === 'manual') {
    return { kind: 'empty', reason: 'list', title: '추적할 보스가 없습니다', description: '보스 관리에서 이번에 잡을 보스를 골라주세요' }
  }
  return { kind: 'empty', reason: 'list', title: '등록된 보스가 없습니다', description: '게임 내 스케줄러에 등록하면 여기에 자동으로 표시됩니다' }
}

const FILTER_EMPTY: BossCardBodyView = {
  kind: 'empty',
  reason: 'filter',
  title: '이 조건에 해당하는 보스가 없습니다',
  description: '솔로·파티 필터를 해제하면 전체 보스를 볼 수 있습니다',
}

/**
 * 캐릭터 카드의 내용. 빈 안내 둘은 묶음마다가 아니라 목록 하나를 보고 가른다. 묶음마다 물으면 검은 마법사를 안 잡는 캐릭터마다 월간이 비었다는
 * 안내가 선다. 자동 추적의 낡은 빈 목록은 등록이 없다는 뜻인지 아직 모르는 것인지 몰라 비워 둔다.
 */
function characterBody(
  character: BossCharacterView,
  list: BossCardList,
  mode: TrackingMode,
  partySizes: Readonly<Record<string, number>>,
): BossCardBodyView {
  if (character.error?.kind === 'characterUnavailable') return { kind: 'unavailable' }
  if (list.displayedCount === 0) return mode === 'manual' || !character.isStale ? emptyListBody(mode) : { kind: 'pending' }
  if (list.filteredCount === 0) return FILTER_EMPTY
  return {
    kind: 'list',
    sections: list.sections.map((section) => ({
      cycle: section.cycle,
      label: section.label,
      count: section.count,
      season: section.season,
      rows: section.bosses.map((boss) => ({
        key: bossRowKey(boss),
        name: bossNameOf(boss.bossKey, boss.apiName),
        difficulty: boss.difficulty,
        portraitAssetId: boss.portraitAssetId,
        partySize: bossPartySize(partySizes, character.ocid, boss),
        status: bossCardStatus(boss, character.level ?? null),
        editable: boss.bossKey !== null,
      })),
    })),
  }
}

/**
 * 파티 인원 창. `opened` 는 열 때의 난이도다. 수동 모드에서 난이도를 고르는 것은 추적 목록을 바꾸는 일이고 그것도 `적용` 을 눌러야 쓴다.
 * 바뀌었는지 알려면 열 때의 값이 있어야 한다.
 */
interface PartyTarget {
  readonly ocid: string
  readonly bossKey: string
  readonly boss: MatchedBoss
  readonly difficulty: BossDifficulty
  readonly opened: BossDifficulty
}

/** 열린 보스 관리. 넓음 · 중간 폭은 그 캐릭터의 창이고, 좁은 폭은 본문 자리에 서는 관리 페이지다 */
type ManageTarget = { readonly kind: 'window'; readonly ocid: string } | { readonly kind: 'page' }

/**
 * 보스 스케줄러의 배선. 앱의 `BossScreen` 과 같은 쿼리와 스토어로 캐릭터마다 목록을 만들어 카드로 넘긴다. 묶음 · 필터 · 시즌 배지 · 줄의
 * 상태는 core 의 `bossCardList` · `bossCardStatus` 가 정하고 여기 남는 것은 배선뿐이다.
 *
 * 좁은 폭은 앱처럼 레일에서 고른 하나를 보인다. 고른 캐릭터는 앱처럼 이 페이지의 칸에 두고 페이지를 떠나면 비운다. 좁은 폭에서 연 보스 관리는
 * 본문 자리에 서는 페이지이고, 그 레일도 같은 칸을 쓴다.
 */
function BossSchedulerContent() {
  const faq = useFaqSheet('boss')
  const { status, characters: storeCharacters, error, trackedOcids, manualCompletedByOcid, refresh } = useBossSchedule()
  const { partySizes, partyShares, manualTrackedByOcid, setPartySetting, partyFilter, setPartyFilter, resetPartyFilter } =
    useBossSchedulerStore()
  const { mode } = useTrackingModeStore()
  const gradeContext = useMvpGradeContext()
  const fetchedAt = useRealtimeFetchedAt()
  const { selectedOcid, select } = useCharacterSelection('boss')
  const clearSelection = useCharacterSelectionStore((state) => state.clearSelection)
  const phone = useFrame() === 'phone'
  const [managing, setManaging] = useState<ManageTarget | null>(null)
  const [party, setParty] = useState<PartyTarget | null>(null)
  // 관리 페이지를 연 때의 스크롤 위치. 닫으면 그 위치에서 보인다.
  const listScroll = useRef(0)

  // 필터 · 고른 캐릭터는 스토어가 들지만 저장하지 않는다. 페이지를 떠나면 처음으로 돌린다. 앱과 같다.
  useEffect(
    () => () => {
      clearSelection('boss')
      resetPartyFilter()
    },
    [clearSelection, resetPartyFilter],
  )
  const closePage = useCallback(() => {
    setManaging(null)
    scrollBackTo(listScroll.current)
  }, [])
  // KST 자정을 넘기면 다시 그린다. 시즌 · 주간 한도가 렌더 때의 시각으로 정해진다.
  useResetBoundaryTick()
  useScheduleSyncErrorToast(error, { onRetry: () => void refresh() })

  const characters = orderByTracked(storeCharacters, trackedOcids ?? [])
  /** 줄을 누르면 그 줄의 보스를 찾는 표. 카드 key 와 줄 key 로 찾는다 */
  const bossesByRow = new Map<string, DisplayedBoss>()

  const cards: BossCardView[] = characters.map((character) => {
    const list = bossCardList(character, { mode, manualTrackedByOcid, manualCompletedByOcid, partySizes, filter: partyFilter })
    for (const section of list.sections) for (const boss of section.bosses) bossesByRow.set(`${character.ocid}|${bossRowKey(boss)}`, boss)
    return {
      key: character.ocid,
      head: {
        name: character.characterName,
        level: character.level ?? null,
        imageUrl: character.imageUrl ?? null,
        worldKey: character.worldKey ?? null,
        unavailable: character.error?.kind === 'characterUnavailable',
      },
      body: characterBody(character, list, mode, partySizes),
    }
  })

  // 추적 목록의 `null` 은 0명이 아니라 아직 안 읽은 것이다.
  const state: BossSchedulerState =
    trackedOcids !== null && trackedOcids.length === 0
      ? { kind: 'no-characters' }
      : characters.length === 0
        ? { kind: 'loading' }
        : { kind: 'cards', cards }
  // 첫 조회가 실패해 그릴 캐릭터가 없으면 도는 표시 대신 빈 자리다. 실패는 토스트가 알린다.
  const shown: BossSchedulerState = state.kind === 'loading' && status === 'error' ? { kind: 'cards', cards: [] } : state

  function openParty(ocid: string, rowKey: string): void {
    const boss = bossesByRow.get(`${ocid}|${rowKey}`)
    if (boss === undefined || boss.bossKey === null) return
    setParty({ ocid, bossKey: boss.bossKey, boss, difficulty: boss.difficulty, opened: boss.difficulty })
  }

  /**
   * `적용` 을 누른 자리. 여기서 처음 쓴다. 수동 모드에서 난이도를 바꿨으면 추적 목록의 난이도도 같은 저장에서 옮긴다. 파티 설정은
   * (보스 · 난이도)에 붙어 있어 목록에 없는 난이도에만 쓰면 갈 곳 없는 줄이 생긴다.
   */
  async function applyParty(next: { partySize: number; shares: BossPartyShareColumns }): Promise<void> {
    const target = party
    if (target === null) return
    const moveTracked = mode === 'manual' && target.difficulty !== target.opened
    // 창은 서버가 받은 뒤에 닫는다. 먼저 닫으면 실패했을 때 고친 값이 사라진다. 다른 기기 때문에 거절되면 저장이 거절 문구를 띄웠으니 닫는다.
    const closes = await saveSettled(
      () =>
        setPartySetting(
          target.ocid,
          target.bossKey,
          target.difficulty,
          {
            // 비율을 쓰면 두 쪽이라 2 다. 배지 · 필터가 그 수를 본다.
            partySize: partySizeForShares({ myShare: next.shares.crystalMyShare, sharesTotal: next.shares.crystalSharesTotal, splitFeePercent: null }, next.partySize),
            shares: next.shares,
          },
          moveTracked,
        ),
      moveTracked ? '추적 목록을 저장하지 못했습니다' : '파티원 수를 저장하지 못했습니다',
    )
    if (closes) setParty(null)
  }

  function openManage(ocid: string): void {
    if (!phone) {
      setManaging({ kind: 'window', ocid })
      return
    }
    listScroll.current = window.scrollY
    window.scrollTo(0, 0)
    setManaging({ kind: 'page' })
  }

  // 링은 주간 보스 하나다. 앱 레일과 같은 core 판정으로 세어 앱 · today 와 수가 같다.
  const rail: BossRailView | undefined = phone
    ? {
        entries: characters.map((character) => ({
          key: character.ocid,
          name: character.characterName,
          level: character.level ?? null,
          imageUrl: character.imageUrl ?? null,
          unavailable: character.error?.kind === 'characterUnavailable',
          rings: [{ label: '주간', ...weeklyBossRingProgress(character, mode, manualTrackedByOcid, manualCompletedByOcid) }],
        })),
        selectedKey: resolveSelectedCharacter(selectedOcid, characters)?.ocid ?? null,
        onSelect: select,
      }
    : undefined

  if (managing?.kind === 'page') {
    return <BossManagePage chosen={selectedOcid} onChoose={select} onClose={closePage} />
  }

  const partyKey = party === null ? null : partySizeKey(party.ocid, party.bossKey, party.difficulty)
  // 표에서 빠진 key 는 후보를 알 수 없다. 지금 난이도 하나만 그려 고르개가 사라지지 않게 한다.
  const partyDifficulties = party === null ? [] : activeDifficultiesNow(party.bossKey)

  return (
    <>
      <StatusStrips page="boss" />
      <BossSchedulerBody
        faq={faq}
        caption={formatFetchedAt(fetchedAt)}
        filter={partyFilter}
        onSelectFilter={setPartyFilter}
        state={shown}
        rail={rail}
        onManage={openManage}
        onEditBoss={openParty}
      />
      {managing?.kind !== 'window' ? null : <BossManageHost ocid={managing.ocid} onClose={() => setManaging(null)} />}
      {party === null || partyKey === null ? null : (
        <PartySizeModal
          bossKey={party.bossKey}
          bossName={bossNameOf(party.bossKey, party.boss.apiName)}
          difficulties={partyDifficulties.length > 0 ? partyDifficulties : [party.difficulty]}
          difficulty={party.difficulty}
          partySize={partySizes[partyKey] ?? 1}
          maxPartySize={getMaxPartySize(party.bossKey, party.difficulty)}
          shares={partyShares[partyKey] ?? NO_SHARES}
          crystalPriceMeso={currentCrystalPriceMeso(party.bossKey, party.difficulty, party.boss.cycle, new Date())}
          // 설정은 앞으로 적힐 기록의 약속이라 이번 주 등급을 보인다.
          autoFee={gradeContext === null ? null : autoFeeFrom(gradeContext, party.ocid, getCurrentKstDateKey(new Date()))}
          onSelectDifficulty={(difficulty) => setParty({ ...party, difficulty })}
          onApply={applyParty}
          onClose={() => setParty(null)}
        />
      )}
    </>
  )
}

/** 보스 스케줄러 페이지의 본문 자리. 로그인을 복원하고 온보딩을 마친 뒤에만 배선을 붙인다. 그 전에 붙이면 빈 저장소를 읽은 조회가 돈다 */
export function BossHost() {
  const { access } = useWebSession()
  return access === 'ready' ? <BossSchedulerContent /> : null
}
