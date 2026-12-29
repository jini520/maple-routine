'use client'

import { sharedMapleIdsOf } from '@maple-routine/core/features/content-scheduler/shared-contents'
import type { ContentTab } from '@maple-routine/core/features/content-scheduler/store'
import { useMapleIdNamesStore } from '@maple-routine/core/features/maple-id/names'
import type { FaqSheetContent } from '@maple-routine/core/types/faq'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'

import type { CharacterRailEntry } from '../../components/organisms/CharacterRail'
import {
  ContentManagePageView,
  UnsavedContentManageNotice,
  useContentManage,
  type ContentManageSource,
} from '../../components/organisms/ContentManageModal'
import { useLeaveGuard } from '../../lib/leave-guard'
import { afterPageEntryReleased, releasePageEntry, restorePageEntry, useBackClosesPage } from '../../navigation/back-closes-page'

/**
 * 좁은 폭의 컨텐츠 관리 페이지 배선. 컨텐츠 스케줄러가 본문 자리에 연다. 주소는 그대로이고 방문 기록을 하나 더해, 휴대폰의 뒤로 가기와 뒤로 단추가
 * 모두 페이지를 닫는다.
 *
 * 바꾼 것이 있는 채로 캐릭터나 메이플 ID 를 바꾸거나, 닫거나, 다른 페이지로 가려 하면 창과 같은 확인 창을 띄운다. 뒤로 가기로 걷힌 방문 기록은
 * 묻는 동안 다시 더한다. 그래야 묻는 창을 닫고 남았을 때 다음 뒤로 가기가 다시 페이지를 닫는다. 저장해도 페이지에 남는다. 고른 캐릭터와
 * 메이플 ID 는 스케줄러와 같은 칸이라 닫은 뒤에도 이어진다.
 *
 * @example <ContentManagePage faq={faq} tab={tab} onSelectTab={setTab} ocid={ocid} onSelectCharacter={select} mapleId={mapleId} onSelectMapleId={setMapleId} source={source} onClose={close} />
 */
export function ContentManagePage({
  faq,
  tab,
  onSelectTab,
  ocid,
  onSelectCharacter,
  mapleId,
  onSelectMapleId,
  source,
  onClose,
}: {
  readonly faq: FaqSheetContent | null
  readonly tab: ContentTab
  readonly onSelectTab: (tab: ContentTab) => void
  /** 일일 · 주간 탭이 다룰 캐릭터 */
  readonly ocid: string
  readonly onSelectCharacter: (ocid: string) => void
  /** 공유 탭이 다룰 메이플 ID. 소속을 모르면 `null` 이고 공유 탭을 두지 않는다 */
  readonly mapleId: string | null
  readonly onSelectMapleId: (mapleId: string) => void
  readonly source: ContentManageSource
  /** 페이지를 닫는다. 더한 방문 기록은 페이지가 걷는다 */
  readonly onClose: () => void
}) {
  const router = useRouter()
  const shownTab = mapleId === null && tab === 'shared' ? 'daily' : tab
  const manage = useContentManage(ocid, mapleId, shownTab, source)
  const mapleIdNames = useMapleIdNamesStore((state) => state.names)
  // 확인 창을 띄우게 한 일. 저장이나 버리기를 고르면 잇는다.
  const [blocked, setBlocked] = useState<(() => void) | null>(null)
  const dirty = useRef(manage.dirty)
  useEffect(() => {
    dirty.current = manage.dirty
  })

  const closePage = useCallback(() => {
    releasePageEntry()
    onClose()
  }, [onClose])
  const onBack = useCallback(() => {
    if (!dirty.current) {
      onClose()
      return
    }
    restorePageEntry()
    setBlocked(() => closePage)
  }, [onClose, closePage])
  useBackClosesPage(true, onBack)
  useLeaveGuard(manage.dirty, (href) =>
    setBlocked(() => () => {
      releasePageEntry()
      afterPageEntryReleased(() => router.push(href))
    }),
  )

  function guarded(proceed: () => void): void {
    if (manage.dirty) setBlocked(() => proceed)
    else proceed()
  }

  const sharedTab = shownTab === 'shared'
  const entries: readonly CharacterRailEntry[] = sharedTab
    ? sharedMapleIdsOf(source.characters, source.mapleIds, mapleIdNames).map((entry) => ({
        key: entry.mapleId,
        name: entry.name,
        level: null,
        imageUrl: entry.representative.imageUrl ?? null,
        rings: [],
      }))
    : source.characters.map((character) => ({
        key: character.ocid,
        name: character.characterName,
        level: character.level ?? null,
        imageUrl: character.imageUrl ?? null,
        unavailable: character.error?.kind === 'characterUnavailable',
        rings: [],
      }))
  const selectedKey = sharedTab ? mapleId : ocid

  return (
    <>
      <ContentManagePageView
        faq={faq}
        tab={shownTab}
        onSelectTab={onSelectTab}
        rail={{
          entries,
          selectedKey,
          onSelect: (key) => {
            if (key !== selectedKey) guarded(() => (sharedTab ? onSelectMapleId(key) : onSelectCharacter(key)))
          },
        }}
        manage={manage}
        onBack={() => guarded(closePage)}
      />
      {blocked === null ? null : (
        <UnsavedContentManageNotice
          saving={manage.saving}
          onSave={() =>
            void manage.save().then((saved) => {
              setBlocked(null)
              if (saved) blocked()
            })
          }
          onDiscard={() => {
            manage.discard()
            setBlocked(null)
            blocked()
          }}
          onCancel={() => setBlocked(null)}
        />
      )}
    </>
  )
}
