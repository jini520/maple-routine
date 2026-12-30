'use client'

import { resolveSelectedCharacter } from '@maple-routine/core/features/character-selection/selected-character'
import { useCharacterSelectionStore } from '@maple-routine/core/features/character-selection/store'
import { useCharacterSelection } from '@maple-routine/core/features/character-selection/use-selection'
import { dailyContentProgress, weeklyContentProgress, weeklyLimitClosedKeys } from '@maple-routine/core/features/content-scheduler/content-completion'
import { characterContentList, sharedContentList, type ContentList } from '@maple-routine/core/features/content-scheduler/content-lists'
import { displayedDailyContents, displayedWeeklyContents } from '@maple-routine/core/features/content-scheduler/displayed-contents'
import { resolveSelectedMapleId, sharedContentsOf, sharedMapleIdsOf } from '@maple-routine/core/features/content-scheduler/shared-contents'
import { useContentSchedulerStore, type ContentTab } from '@maple-routine/core/features/content-scheduler/store'
import { useContentSchedule } from '@maple-routine/core/features/content-scheduler/use-content-schedule'
import type { ContentCharacterView } from '@maple-routine/core/features/content-scheduler/views'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { useMapleIdNamesStore } from '@maple-routine/core/features/maple-id/names'
import { useMapleIdOwners } from '@maple-routine/core/features/maple-id/use-maple-id-owners'
import { useResetBoundaryTick } from '@maple-routine/core/features/query/reset-timer'
import { useRealtimeFetchedAt } from '@maple-routine/core/features/refresh/freshness'
import { useScheduleSyncErrorToast } from '@maple-routine/core/features/schedule-sync/use-sync-error-toast'
import { useTrackingModeStore } from '@maple-routine/core/features/tracking-mode/store'
import { getCurrentBossProfitPeriod } from '@maple-routine/core/lib/boss/boss-profit-period'
import { formatFetchedAt } from '@maple-routine/core/lib/data-freshness'
import { orderByTracked } from '@maple-routine/core/lib/scheduler/tracked-order'
import type { TrackingMode } from '@maple-routine/core/storage/tracking-mode'
import { useCallback, useEffect, useRef, useState } from 'react'

import type { CharacterRailEntry } from '../../components/organisms/CharacterRail'
import { ContentManageModal } from '../../components/organisms/ContentManageModal'
import { StatusStrips } from '../../components/organisms/StatusStrips'
import {
  ContentSchedulerBody,
  type ContentCardBodyView,
  type ContentCardView,
  type ContentRailView,
  type ContentSchedulerState,
} from '../../components/templates/ContentSchedulerBody'
import { useFrame } from '../../frame/use-frame'
import { scrollBackTo } from '../../navigation/back-closes-page'
import { useWebSession } from '../web-shell'
import { ContentManagePage } from './content-manage-page'

const TAB_LABELS: Record<ContentTab, string> = { daily: '일일', weekly: '주간', shared: '공유' }
const TAB_TARGETS: Record<ContentTab, string> = { daily: '매일 챙길', weekly: '주간', shared: '공유' }

/** 열린 관리 창. 일일 · 주간 탭은 그 캐릭터, 공유 탭은 그 메이플 ID 다. 좁은 폭에서 연 관리는 창이 아니라 페이지다 */
type ManageTarget = { readonly kind: 'window'; readonly ocid: string; readonly mapleId: string | null; readonly tab: ContentTab } | { readonly kind: 'page' }

/** 비었을 때의 안내. 앱과 같은 글이다. 수동 추적은 고르라고, 자동 추적은 게임에 등록하라고 한다 */
function emptyBody(tab: ContentTab, mode: TrackingMode): ContentCardBodyView {
  if (mode === 'manual') {
    return { kind: 'empty', title: `추적할 ${TAB_LABELS[tab]} 컨텐츠가 없습니다`, description: `컨텐츠 관리에서 ${TAB_TARGETS[tab]} 항목을 골라주세요` }
  }
  return { kind: 'empty', title: `등록된 ${TAB_LABELS[tab]} 컨텐츠가 없습니다`, description: '게임 내 스케줄러에 등록하면 여기에 자동으로 표시됩니다' }
}

/** 캐릭터 카드의 내용. 자동 추적의 낡은 빈 목록은 등록이 없다는 뜻인지 아직 모르는 것인지 몰라 비워 둔다 */
function characterBody(character: ContentCharacterView, list: ContentList, tab: ContentTab, mode: TrackingMode): ContentCardBodyView {
  if (character.error?.kind === 'characterUnavailable') return { kind: 'unavailable' }
  if (list.itemCount > 0) return { kind: 'list', list }
  return mode === 'manual' || !character.isStale ? emptyBody(tab, mode) : { kind: 'pending' }
}

/**
 * 컨텐츠 스케줄러의 배선. 앱의 `ContentScreen` 과 같은 쿼리와 스토어로 캐릭터(공유 탭은 메이플 ID)마다 목록을 만들어 카드로 넘긴다.
 * 목록 계산은 core 의 `characterContentList` · `sharedContentList` 가 하고 여기 남는 것은 배선뿐이다. 컨텐츠 관리 창이 쓰는 값도 여기서
 * 읽어 넘긴다.
 *
 * 좁은 폭은 앱처럼 레일에서 고른 하나를 보인다. 고른 캐릭터는 앱처럼 이 페이지의 칸에 두고 페이지를 떠나면 비운다. 좁은 폭에서 연 컨텐츠
 * 관리는 본문 자리에 서는 페이지다. 폰을 가로로 돌려 중간 폭이 되어도 열어 둔다. 더한 방문 기록을 뒤로 가기가 걷으면 닫힌다.
 */
function ContentSchedulerContent() {
  const faq = useFaqSheet('content')
  const manageFaq = useFaqSheet('content-manage')
  const { status, characters: storeCharacters, error, trackedOcids, refresh } = useContentSchedule()
  const manualTrackedByOcid = useContentSchedulerStore((state) => state.manualTrackedByOcid)
  const tab = useContentSchedulerStore((state) => state.activeTab)
  const setTab = useContentSchedulerStore((state) => state.setActiveTab)
  const resetView = useContentSchedulerStore((state) => state.resetView)
  const saveManualContentDraft = useContentSchedulerStore((state) => state.saveManualContentDraft)
  const saveManualSharedDraft = useContentSchedulerStore((state) => state.saveManualSharedDraft)
  const { mode } = useTrackingModeStore()
  const mapleIds = useMapleIdOwners(trackedOcids ?? [])
  const mapleIdNames = useMapleIdNamesStore((state) => state.names)
  const fetchedAt = useRealtimeFetchedAt()
  const selectedMapleId = useContentSchedulerStore((state) => state.selectedMapleId)
  const setSelectedMapleId = useContentSchedulerStore((state) => state.setSelectedMapleId)
  const { selectedOcid, select } = useCharacterSelection('content')
  const clearSelection = useCharacterSelectionStore((state) => state.clearSelection)
  const phone = useFrame() === 'phone'
  const [managing, setManaging] = useState<ManageTarget | null>(null)
  // 관리 페이지를 연 때의 스크롤 위치. 닫으면 그 위치에서 보인다.
  const listScroll = useRef(0)

  // 탭 · 고른 캐릭터는 스토어가 들지만 저장하지 않는다. 페이지를 떠나면 처음으로 돌린다. 앱과 같다.
  useEffect(
    () => () => {
      clearSelection('content')
      resetView()
    },
    [clearSelection, resetView],
  )
  const closeManage = useCallback(() => setManaging(null), [])
  const closePage = useCallback(() => {
    setManaging(null)
    scrollBackTo(listScroll.current)
  }, [])
  // KST 자정을 넘기면 다시 그린다. 기간 값이 렌더 때의 시각으로 정해진다.
  useResetBoundaryTick()
  useScheduleSyncErrorToast(error, { onRetry: () => void refresh() })

  const characters = orderByTracked(storeCharacters, trackedOcids ?? [])
  const weeklyPeriodKey = getCurrentBossProfitPeriod('weekly', new Date()).periodKey
  const sharedEntries = sharedMapleIdsOf(characters, mapleIds, mapleIdNames)

  function cardsOf(): ContentCardView[] {
    if (tab === 'shared') {
      if (mapleIds === null) return []
      return sharedEntries.map((entry) => {
        const list = sharedContentList(
          sharedContentsOf({ characters, ofOcid: mapleIds.ofOcid, manualTrackedByOcid }, entry.mapleId, mode, weeklyPeriodKey),
        )
        const members = characters.filter((character) => mapleIds.ofOcid[character.ocid] === entry.mapleId)
        return {
          key: entry.mapleId,
          head: { kind: 'mapleId', name: entry.name, members: members.map((member) => member.characterName) },
          body: list.groups.length === 0 ? emptyBody(tab, mode) : { kind: 'list', list },
        }
      })
    }
    return characters.map((character) => {
      const list = characterContentList(character, tab, { manualItems: manualTrackedByOcid[character.ocid] ?? [], mode, weeklyPeriodKey })
      return {
        key: character.ocid,
        head: {
          kind: 'character',
          name: character.characterName,
          level: character.level ?? null,
          imageUrl: character.imageUrl ?? null,
          worldKey: character.worldKey ?? null,
          unavailable: character.error?.kind === 'characterUnavailable',
        },
        body: characterBody(character, list, tab, mode),
      }
    })
  }

  // 추적 목록의 `null` 은 0명이 아니라 아직 안 읽은 것이다. 소속을 못 읽은 공유 탭도 빈 것이 아니라 모르는 것이다.
  const state: ContentSchedulerState =
    trackedOcids !== null && trackedOcids.length === 0
      ? { kind: 'no-characters' }
      : characters.length === 0 || (tab === 'shared' && mapleIds === null)
        ? { kind: 'loading' }
        : { kind: 'cards', cards: cardsOf() }
  // 첫 조회가 실패해 그릴 캐릭터가 없으면 도는 표시 대신 빈 자리다. 실패는 토스트가 알린다.
  const shown: ContentSchedulerState = state.kind === 'loading' && status === 'error' ? { kind: 'cards', cards: [] } : state

  // 레일과 관리 페이지가 같은 규칙으로 고른다. 폴백을 화면마다 두면 같은 칸인데 화면마다 다른 캐릭터가 된다.
  const selected = resolveSelectedCharacter(selectedOcid, characters)
  const shownMapleId = resolveSelectedMapleId(selectedMapleId, sharedEntries, selected?.ocid ?? null, mapleIds)
  const source = { characters, mapleIds, manualTrackedByOcid, saveManualContentDraft, saveManualSharedDraft }

  function openManage(key: string): void {
    if (phone) {
      listScroll.current = window.scrollY
      window.scrollTo(0, 0)
      setManaging({ kind: 'page' })
      return
    }
    if (tab === 'shared') {
      const entry = sharedEntries.find((candidate) => candidate.mapleId === key)
      if (entry !== undefined) setManaging({ kind: 'window', ocid: entry.representative.ocid, mapleId: entry.mapleId, tab })
      return
    }
    setManaging({ kind: 'window', ocid: key, mapleId: mapleIds?.ofOcid[key] ?? null, tab })
  }

  // 링 하나를 좌 · 우 반원으로 가른다. 왼쪽 일일, 오른쪽 주간이다. 앱 레일과 같은 core 판정으로 세어 앱 · today 와 수가 같다.
  function characterRail(character: ContentCharacterView): CharacterRailEntry {
    const input = { dailyContents: character.dailyContents, weeklyContents: character.weeklyContents, manualItems: manualTrackedByOcid[character.ocid] ?? [] }
    const level = character.level ?? null
    return {
      key: character.ocid,
      name: character.characterName,
      level,
      imageUrl: character.imageUrl ?? null,
      unavailable: character.error?.kind === 'characterUnavailable',
      rings: [
        { label: '일일', ...dailyContentProgress(displayedDailyContents(input, mode, weeklyPeriodKey), level) },
        {
          label: '주간',
          ...weeklyContentProgress(displayedWeeklyContents(input, mode, weeklyPeriodKey), level, weeklyLimitClosedKeys(character.weeklyContents)),
        },
      ],
    }
  }

  // 공유 탭 레일은 메이플 ID 칸이다. 얼굴은 대표 캐릭터, 둥근 이름은 별칭이고 링과 레벨이 없다.
  const rail: ContentRailView | undefined = phone
    ? tab === 'shared'
      ? {
          entries: sharedEntries.map((entry) => ({ key: entry.mapleId, name: entry.name, level: null, imageUrl: entry.representative.imageUrl ?? null, rings: [] })),
          selectedKey: shownMapleId,
          onSelect: setSelectedMapleId,
        }
      : { entries: characters.map(characterRail), selectedKey: selected?.ocid ?? null, onSelect: select }
    : undefined

  if (managing?.kind === 'page' && selected !== null) {
    return (
      <ContentManagePage
        faq={manageFaq}
        tab={tab}
        onSelectTab={setTab}
        ocid={selected.ocid}
        onSelectCharacter={select}
        mapleId={shownMapleId}
        onSelectMapleId={setSelectedMapleId}
        source={source}
        onClose={closePage}
      />
    )
  }

  return (
    <>
      <StatusStrips page="content" />
      <ContentSchedulerBody
        faq={faq}
        caption={formatFetchedAt(fetchedAt)}
        tab={tab}
        onSelectTab={setTab}
        state={shown}
        rail={rail}
        onManage={mode === 'manual' ? openManage : undefined}
      />
      {managing?.kind !== 'window' ? null : (
        <ContentManageModal ocid={managing.ocid} mapleId={managing.mapleId} initialTab={managing.tab} source={source} onClose={closeManage} />
      )}
    </>
  )
}

/** 컨텐츠 스케줄러 페이지의 본문 자리. 로그인을 복원하고 온보딩을 마친 뒤에만 배선을 붙인다. 그 전에 붙이면 빈 저장소를 읽은 조회가 돈다 */
export function ContentHost() {
  const { access } = useWebSession()
  return access === 'ready' ? <ContentSchedulerContent /> : null
}
