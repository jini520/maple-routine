'use client'

import { useBossSchedule } from '@maple-routine/core/features/boss-scheduler/use-boss-schedule'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { useScheduleSyncErrorToast } from '@maple-routine/core/features/schedule-sync/use-sync-error-toast'
import { orderByTracked } from '@maple-routine/core/lib/scheduler/tracked-order'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

import { BossManageContent, UnsavedBossManageNotice, useBossManage } from '../../../components/organisms/BossManageModal'
import { BossManageBody, type BossManagePageState } from '../../../components/templates/BossManageBody'
import { useLeaveGuard } from '../../../lib/leave-guard'
import { useWebSession } from '../../web-shell'
import { useBossManageSource } from '../boss-manage-host'

/** 저장하지 않은 채 가려던 곳. 확인 창에서 고르면 그리로 간다 */
type Leaving = { readonly kind: 'character'; readonly ocid: string } | { readonly kind: 'page'; readonly href: string }

/**
 * 보스 관리 페이지의 배선. 창과 같은 값으로 고른 캐릭터의 초안 · 저장을 쓴다. 처음에는 추적 차례의 첫 캐릭터를 고르고, 저장해도 페이지에
 * 남는다. 바꾼 것이 있는 채로 다른 캐릭터를 고르거나 다른 페이지로 가려 하면 창과 같은 확인 창을 띄운다. 앱 보스 관리 화면이 캐릭터를
 * 바꾸거나 `←` 로 나갈 때 묻는 것과 같다.
 */
function BossManagePageContent() {
  const faq = useFaqSheet('boss-manage')
  const router = useRouter()
  const { status, characters: storeCharacters, error, trackedOcids, refresh } = useBossSchedule()
  const characters = orderByTracked(storeCharacters, trackedOcids ?? [])
  const source = useBossManageSource(characters)
  const [chosen, setChosen] = useState<string | null>(null)
  const [leaving, setLeaving] = useState<Leaving | null>(null)
  // 고른 캐릭터가 추적에서 빠지면 첫 캐릭터로 옮긴다.
  const selectedOcid = characters.some((character) => character.ocid === chosen) ? chosen : (characters[0]?.ocid ?? null)
  const manage = useBossManage(selectedOcid ?? '', source)

  useScheduleSyncErrorToast(error, { onRetry: () => void refresh() })
  useLeaveGuard(manage.dirty, (href) => setLeaving({ kind: 'page', href }))

  function select(ocid: string): void {
    if (ocid === selectedOcid) return
    if (manage.dirty) setLeaving({ kind: 'character', ocid })
    else setChosen(ocid)
  }

  function go(target: Leaving): void {
    setLeaving(null)
    if (target.kind === 'character') setChosen(target.ocid)
    else router.push(target.href)
  }

  // 추적 목록의 `null` 은 0명이 아니라 아직 안 읽은 것이다. 첫 조회가 실패해 그릴 캐릭터가 없으면 도는 표시 대신 빈 자리다.
  const state: BossManagePageState =
    trackedOcids !== null && trackedOcids.length === 0
      ? { kind: 'no-characters' }
      : characters.length === 0 && status !== 'error'
        ? { kind: 'loading' }
        : {
            kind: 'ready',
            characters: characters.map((character) => ({
              ocid: character.ocid,
              name: character.characterName,
              level: character.level ?? null,
              imageUrl: character.imageUrl ?? null,
              worldKey: character.worldKey ?? null,
              unavailable: character.error?.kind === 'characterUnavailable',
            })),
            selectedOcid,
            onSelect: select,
            panel: <BossManageContent {...manage.content} />,
            save: { canSave: manage.dirty, saving: manage.saving, onSave: () => void manage.save() },
          }

  return (
    <>
      <BossManageBody faq={faq} state={state} />
      {manage.overlay}
      {leaving === null ? null : (
        <UnsavedBossManageNotice
          saving={manage.saving}
          onSave={() =>
            void manage.save().then((saved) => {
              if (saved) go(leaving)
              else setLeaving(null)
            })
          }
          onDiscard={() => {
            manage.discard()
            go(leaving)
          }}
          onCancel={() => setLeaving(null)}
        />
      )}
    </>
  )
}

/** 보스 관리 페이지. 로그인을 마친 뒤에만 그린다 */
export function BossManagePageHost() {
  const { access } = useWebSession()
  return access === 'ready' ? <BossManagePageContent /> : null
}
