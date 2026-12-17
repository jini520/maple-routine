'use client'

import { contentArtOf } from '@maple-routine/core/features/content-scheduler/content-art'
import { contentManageGroups } from '@maple-routine/core/features/content-scheduler/content-lists'
import {
  applyContentManageDraft,
  changedContentManageDraft,
  changedSharedManageDraft,
  EMPTY_CONTENT_MANAGE_DRAFT,
  hasContentManageChanges,
  isContentTracked,
  isSharedDraftTracked,
  toggledContentManageDraft,
  toggledSharedManageDraft,
  type ContentManageDraft,
  type SharedManageDraft,
} from '@maple-routine/core/features/content-scheduler/manage-draft'
import { ocidsOfMapleId, sharedMapleIdsOf } from '@maple-routine/core/features/content-scheduler/shared-contents'
import type { ContentSchedulerStore, ContentTab } from '@maple-routine/core/features/content-scheduler/store'
import type { ContentCharacterView } from '@maple-routine/core/features/content-scheduler/views'
import { useGameTable } from '@maple-routine/core/features/game-data/sync'
import { useMapleIdNamesStore } from '@maple-routine/core/features/maple-id/names'
import type { MapleIdOwners } from '@maple-routine/core/features/maple-id/owners'
import { useToastStore } from '@maple-routine/core/features/toast/store'
import { getCurrentBossProfitPeriod } from '@maple-routine/core/lib/boss/boss-profit-period'
import { isGuildContent } from '@maple-routine/core/lib/scheduler/content-category'
import type { ContentArt } from '@maple-routine/core/features/content-scheduler/content-art'
import { useId, useState, type ReactNode } from 'react'

import { useNowMs } from '../../lib/use-now'
import { Button } from '../atoms/Button'
import { IconButton } from '../atoms/IconButton'
import { ContentRow } from '../molecules/ContentRow'
import { Segment } from '../molecules/Segment'
import { MapleIdCardHead, type ContentCardHeadView } from './ContentScheduleCard'
import { ModalFrame } from './ModalFrame'
import { NoticeModal } from './NoticeModal'
import { CharacterCardHead, CharacterUnavailableNotice, GroupHeader } from './ScheduleCard'

const TAB_LABELS: Record<ContentTab, string> = { daily: '일일', weekly: '주간', shared: '공유' }
/** 주간 기간을 다시 셀 간격. 창을 연 채 주가 바뀌어도 기간이 따라온다 */
const NOW_TICK_MS = 60_000

/** 관리 창의 줄 하나 */
export interface ContentManageRowView {
  readonly key: string
  readonly name: string
  readonly art: ContentArt
  readonly checked: boolean
  /** 길드에 가입하지 않은 캐릭터의 꺼진 길드 줄. 켤 수 없다 */
  readonly locked: boolean
}

export interface ContentManageGroupView {
  readonly key: string
  readonly label: string
  readonly rows: readonly ContentManageRowView[]
}

/** 묶음 높이. 두 열에 나눌 때 쓴다. 제목 17 · 사이 6 · 줄 56 · 줄 사이 6 */
function groupHeight(group: ContentManageGroupView): number {
  return 17 + 6 + group.rows.length * 56 + Math.max(group.rows.length - 1, 0) * 6
}

/** 묶음을 두 열에 차례대로, 짧은 열부터 나눈다. 높이가 같으면 왼쪽이다 */
function splitGroups(groups: readonly ContentManageGroupView[]): ContentManageGroupView[][] {
  const columns: ContentManageGroupView[][] = [[], []]
  const heights = [0, 0]
  for (const group of groups) {
    const column = heights[1] < heights[0] ? 1 : 0
    columns[column].push(group)
    heights[column] += groupHeight(group)
  }
  return columns
}

function ManageRow({ row, onToggle }: { readonly row: ContentManageRowView; readonly onToggle: (key: string) => void }) {
  return (
    <div className="relative">
      <button
        type="button"
        role="checkbox"
        aria-checked={row.checked}
        disabled={row.locked}
        onClick={() => onToggle(row.key)}
        className="block w-full rounded-xl text-left transition-transform active:scale-[.985] disabled:active:scale-100"
      >
        <ContentRow name={row.name} art={row.art} checked={row.checked} />
      </button>
      {row.locked ? (
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-xl bg-scrim/60 text-sm font-bold text-media-ink">
          길드 가입 시 진행 가능
        </span>
      ) : null}
    </div>
  )
}

/**
 * 컨텐츠 관리 창의 모양. 720 창에 제목 · 닫기, 대상(캐릭터나 메이플 ID)과 `일일 | 주간 | 공유`, 두 열의 묶음, 바닥의 `저장` 이다.
 *
 * @example <ContentManageWindow head={head} tab={tab} tabs={tabs} onSelectTab={setTab} groups={groups} onToggle={toggle} … />
 */
export function ContentManageWindow({
  head,
  tab,
  tabs,
  onSelectTab,
  groups,
  notice,
  onToggle,
  canSave,
  saving,
  onSave,
  onClose,
}: {
  readonly head: ContentCardHeadView | null
  readonly tab: ContentTab
  readonly tabs: readonly ContentTab[]
  readonly onSelectTab: (tab: ContentTab) => void
  readonly groups: readonly ContentManageGroupView[]
  /** 묶음 대신 설 안내. 캐릭터를 조회할 수 없을 때다 */
  readonly notice?: ReactNode
  readonly onToggle: (key: string) => void
  readonly canSave: boolean
  readonly saving: boolean
  readonly onSave: () => void
  readonly onClose: () => void
}) {
  const titleId = useId()
  return (
    <ModalFrame width={720} labelledBy={titleId} onClose={onClose} className="max-h-[82dvh] overflow-hidden rounded-[28px]">
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-[22px] pt-[22px] pb-1">
        <div className="flex items-center gap-2.5">
          <h2 id={titleId} className="min-w-0 flex-1 truncate text-lg font-bold text-text">
            컨텐츠 관리
          </h2>
          <IconButton label="닫기" icon="x" onClick={onClose} />
        </div>
        <div className="flex min-h-11 items-center gap-2.5">
          <div className="min-w-0 flex-1">
            {head === null ? null : head.kind === 'character' ? <CharacterCardHead {...head} /> : <MapleIdCardHead {...head} />}
          </div>
          <Segment label="주기" size="lg" options={tabs} selected={tab} onSelect={onSelectTab} labelOf={(value) => TAB_LABELS[value]} />
        </div>
        {notice === undefined ? (
          <div className="flex items-start gap-4">
            {splitGroups(groups).map((column, index) => (
              <div key={index} className="flex min-w-0 flex-1 flex-col gap-[27px]">
                {column.map((group) => (
                  <section key={group.key} className="flex flex-col gap-1.5">
                    <GroupHeader label={group.label} count={`추적 ${group.rows.filter((row) => row.checked).length}/${group.rows.length}`} />
                    {group.rows.map((row) => (
                      <ManageRow key={row.key} row={row} onToggle={onToggle} />
                    ))}
                  </section>
                ))}
              </div>
            ))}
          </div>
        ) : (
          notice
        )}
      </div>
      <div className="flex shrink-0 px-[22px] pt-4 pb-[22px]">
        <Button variant="primary" disabled={!canSave} busy={saving} onClick={onSave} className="w-full">
          저장
        </Button>
      </div>
    </ModalFrame>
  )
}

/** 초안. 캐릭터 초안은 그 ocid, 공유 초안은 그 메이플 ID 의 것이다 */
interface Drafts {
  readonly character: ContentManageDraft
  readonly shared: SharedManageDraft
}

const EMPTY_DRAFTS: Drafts = { character: EMPTY_CONTENT_MANAGE_DRAFT, shared: {} }

/** 창이 그리고 저장하는 값. 배선이 스토어 · 쿼리에서 읽어 넘긴다 */
export interface ContentManageSource extends Pick<ContentSchedulerStore, 'manualTrackedByOcid' | 'saveManualContentDraft' | 'saveManualSharedDraft'> {
  /** 추적 차례로 선 캐릭터 */
  readonly characters: readonly ContentCharacterView[]
  /** 메이플 ID 소속. 아직 모르면 `null` 이다 */
  readonly mapleIds: MapleIdOwners | null
}

/**
 * 컨텐츠 관리 창. 앱의 컨텐츠 관리 화면과 같은 초안 · 저장이다. 카드의 `컨텐츠 관리` 로 열리고, 그 카드의 캐릭터(공유 카드면 그 메이플
 * ID 의 대표 캐릭터)와 메이플 ID 를 다룬다. 창에는 캐릭터를 바꾸는 레일이 없다. 다른 캐릭터는 그 카드에서 연다.
 *
 * 저장하면 닫힌다. 바꾼 것이 있는 채로 닫으려 하면 저장할지 묻는다. `저장` 은 저장하고 닫고, `버리기` 는 버리고 닫고, X 는 묻는 창만
 * 닫는다. 캐릭터 · 추적 목록 · 메이플 ID 소속과 저장은 배선이 읽어 넘긴다.
 *
 * @example <ContentManageModal ocid={ocid} mapleId={mapleId} initialTab="daily" source={source} onClose={close} />
 */
export function ContentManageModal({
  ocid,
  mapleId,
  initialTab,
  source,
  onClose,
}: {
  /** 일일 · 주간 탭이 다룰 캐릭터 */
  readonly ocid: string
  /** 공유 탭이 다룰 메이플 ID. 소속을 모르면 `null` 이고 공유 탭을 두지 않는다 */
  readonly mapleId: string | null
  readonly initialTab: ContentTab
  readonly source: ContentManageSource
  readonly onClose: () => void
}) {
  useGameTable('contents')
  const { characters, mapleIds, manualTrackedByOcid, saveManualContentDraft, saveManualSharedDraft } = source
  const nowMs = useNowMs(NOW_TICK_MS)
  const mapleIdNames = useMapleIdNamesStore((state) => state.names)
  const [tab, setTab] = useState<ContentTab>(mapleId === null && initialTab === 'shared' ? 'daily' : initialTab)
  const [drafts, setDrafts] = useState<Drafts>(EMPTY_DRAFTS)
  const [saving, setSaving] = useState(false)
  const [confirming, setConfirming] = useState(false)

  const character = characters.find((candidate) => candidate.ocid === ocid) ?? null
  const storedItems = manualTrackedByOcid[ocid] ?? []
  const sharedEntry = sharedMapleIdsOf(characters, mapleIds, mapleIdNames).find((entry) => entry.mapleId === mapleId) ?? null
  const sharedOcids = mapleId === null || mapleIds === null ? [] : ocidsOfMapleId(characters, mapleIds.ofOcid, mapleId)
  const sharedLists = sharedOcids.map((member) => manualTrackedByOcid[member] ?? [])

  const characterChanges = changedContentManageDraft(drafts.character, storedItems)
  const sharedChanges = changedSharedManageDraft(drafts.shared, sharedLists)
  const dirty = hasContentManageChanges(characterChanges) || Object.keys(sharedChanges).length > 0
  const draftedItems = applyContentManageDraft(storedItems, drafts.character)

  const tabs: readonly ContentTab[] = mapleId === null ? ['daily', 'weekly'] : ['daily', 'weekly', 'shared']
  const weeklyPeriodKey = getCurrentBossProfitPeriod('weekly', new Date(nowMs)).periodKey

  const head: ContentCardHeadView | null =
    tab === 'shared'
      ? sharedEntry === null
        ? null
        : {
            kind: 'mapleId',
            name: sharedEntry.name,
            members: characters.filter((member) => sharedOcids.includes(member.ocid)).map((member) => member.characterName),
          }
      : character === null
        ? null
        : {
            kind: 'character',
            name: character.characterName,
            level: character.level ?? null,
            imageUrl: character.imageUrl ?? null,
            worldKey: character.worldKey ?? null,
            unavailable: character.error?.kind === 'characterUnavailable',
          }

  function isChecked(key: string): boolean {
    return tab === 'shared' ? isSharedDraftTracked(drafts.shared, sharedLists, key) : isContentTracked(draftedItems, tab, key)
  }

  // 길드에 가입하지 않은 캐릭터는 길드 컨텐츠를 새로 켤 수 없다. 이미 켠 줄은 끌 수 있게 둔다.
  const hasNoGuild = character?.guildName === null
  const unavailable = tab !== 'shared' && head?.kind === 'character' && head.unavailable
  const groups: ContentManageGroupView[] = unavailable
    ? []
    : contentManageGroups(tab, weeklyPeriodKey).map((group) => ({
        key: group.category,
        label: group.label,
        rows: group.items.map(({ entry, displayName }) => {
          const checked = isChecked(entry.key)
          const stored = tab !== 'shared' && isContentTracked(storedItems, tab, entry.key)
          return {
            key: entry.key,
            name: displayName,
            art: contentArtOf(entry.key),
            checked,
            locked: tab !== 'shared' && hasNoGuild && isGuildContent(entry) && !checked && !stored,
          }
        }),
      }))

  function toggle(key: string): void {
    if (tab === 'shared') setDrafts((current) => ({ ...current, shared: toggledSharedManageDraft(current.shared, sharedLists, key) }))
    else {
      const kind = tab
      setDrafts((current) => ({ ...current, character: toggledContentManageDraft(current.character, storedItems, kind, key) }))
    }
  }

  async function save(): Promise<boolean> {
    setSaving(true)
    try {
      if (hasContentManageChanges(characterChanges)) await saveManualContentDraft(ocid, characterChanges)
      if (Object.keys(sharedChanges).length > 0) await saveManualSharedDraft(sharedOcids, sharedChanges)
      return true
    } catch {
      useToastStore.getState().showError('추적 목록을 저장하지 못했습니다')
      return false
    } finally {
      setSaving(false)
    }
  }

  function requestClose(): void {
    if (dirty) setConfirming(true)
    else onClose()
  }

  return (
    <>
      <ContentManageWindow
        head={head}
        tab={tab}
        tabs={tabs}
        onSelectTab={setTab}
        groups={groups}
        notice={unavailable ? <CharacterUnavailableNotice /> : undefined}
        onToggle={toggle}
        canSave={dirty}
        saving={saving}
        onSave={() => void save().then((saved) => saved && onClose())}
        onClose={requestClose}
      />
      {confirming ? (
        <NoticeModal
          title="저장하지 않은 변경이 있어요"
          description="바꾼 내용을 저장할까요?"
          action={{
            label: '저장',
            busy: saving,
            onClick: () =>
              void save().then((saved) => {
                setConfirming(false)
                if (saved) onClose()
              }),
          }}
          secondary={{ label: '버리기', danger: true, onClick: onClose }}
          onClose={() => setConfirming(false)}
        />
      ) : null}
    </>
  )
}
