'use client'

import { characterContentList, sharedContentList, type ContentList } from '@maple-routine/core/features/content-scheduler/content-lists'
import { sharedContentsOf, sharedMapleIdsOf } from '@maple-routine/core/features/content-scheduler/shared-contents'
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
import { useEffect, useState } from 'react'

import { ContentManageModal } from '../../components/organisms/ContentManageModal'
import {
  ContentSchedulerBody,
  type ContentCardBodyView,
  type ContentCardView,
  type ContentSchedulerState,
} from '../../components/templates/ContentSchedulerBody'
import { useWebSession } from '../web-shell'

const TAB_LABELS: Record<ContentTab, string> = { daily: '일일', weekly: '주간', shared: '공유' }
const TAB_TARGETS: Record<ContentTab, string> = { daily: '매일 챙길', weekly: '주간', shared: '공유' }

/** 열린 관리 창. 일일 · 주간 탭은 그 캐릭터, 공유 탭은 그 메이플 ID 다 */
interface ManageTarget {
  readonly ocid: string
  readonly mapleId: string | null
  readonly tab: ContentTab
}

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
 */
function ContentSchedulerContent() {
  const faq = useFaqSheet('content')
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
  const [managing, setManaging] = useState<ManageTarget | null>(null)

  // 탭은 스토어가 들지만 저장하지 않는다. 페이지를 떠나면 처음 탭으로 돌린다. 앱과 같다.
  useEffect(() => () => resetView(), [resetView])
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

  function openManage(key: string): void {
    if (tab === 'shared') {
      const entry = sharedEntries.find((candidate) => candidate.mapleId === key)
      if (entry !== undefined) setManaging({ ocid: entry.representative.ocid, mapleId: entry.mapleId, tab })
      return
    }
    setManaging({ ocid: key, mapleId: mapleIds?.ofOcid[key] ?? null, tab })
  }

  return (
    <>
      <ContentSchedulerBody
        faq={faq}
        caption={formatFetchedAt(fetchedAt)}
        tab={tab}
        onSelectTab={setTab}
        state={shown}
        onManage={mode === 'manual' ? openManage : undefined}
      />
      {managing === null ? null : (
        <ContentManageModal
          ocid={managing.ocid}
          mapleId={managing.mapleId}
          initialTab={managing.tab}
          source={{ characters, mapleIds, manualTrackedByOcid, saveManualContentDraft, saveManualSharedDraft }}
          onClose={() => setManaging(null)}
        />
      )}
    </>
  )
}

/** 컨텐츠 스케줄러 페이지의 본문 자리. 로그인을 복원하고 온보딩을 마친 뒤에만 배선을 붙인다. 그 전에 붙이면 빈 저장소를 읽은 조회가 돈다 */
export function ContentHost() {
  const { access } = useWebSession()
  return access === 'ready' ? <ContentSchedulerContent /> : null
}
