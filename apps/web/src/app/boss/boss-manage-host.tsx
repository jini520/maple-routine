'use client'

import { useBossSchedulerStore } from '@maple-routine/core/features/boss-scheduler/store'
import { useBossSchedule } from '@maple-routine/core/features/boss-scheduler/use-boss-schedule'
import type { BossCharacterView } from '@maple-routine/core/features/boss-scheduler/views'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { useMvpGradeContext } from '@maple-routine/core/features/mvp-grade/store'
import { useTrackingModeStore } from '@maple-routine/core/features/tracking-mode/store'
import { useTutorialPage } from '@maple-routine/core/features/tutorial/use-tutorial-page'
import { orderByTracked } from '@maple-routine/core/lib/scheduler/tracked-order'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'

import { BossManageContent, BossManageModal, UnsavedBossManageNotice, useBossManage, type BossManageSource } from '../../components/organisms/BossManageModal'
import { BossManageBody, type BossManagePageState } from '../../components/templates/BossManageBody'
import { useFrame } from '../../frame/use-frame'
import { useLeaveGuard } from '../../lib/leave-guard'
import { afterPageEntryReleased, releasePageEntry, restorePageEntry, useBackClosesPage } from '../../navigation/back-closes-page'

/**
 * 보스 관리가 그리고 저장하는 값. 스케줄 관리 방법 · 추적 목록 · 파티 설정 · MVP 등급과 저장을 스토어에서 읽어 준 캐릭터와 묶는다. 창과
 * 페이지가 같은 자리에서 읽는다.
 *
 * @example const source = useBossManageSource(characters)
 */
export function useBossManageSource(characters: readonly BossCharacterView[]): BossManageSource {
  const { partySizes, partyShares, manualTrackedByOcid, saveBossManageDraft } = useBossSchedulerStore()
  const { mode } = useTrackingModeStore()
  const gradeContext = useMvpGradeContext()
  return { characters, mode, gradeContext, partySizes, partyShares, manualTrackedByOcid, saveBossManageDraft }
}

/** 보스 관리에 처음 들어온 사람에게 튜토리얼을 띄운다. 조회할 수 없는 캐릭터는 목록이 서지 않아 띄우지 않는다 */
function useBossManageTutorial(character: BossCharacterView | undefined): void {
  const layout = useFrame() === 'phone' ? 'narrow' : 'wide'
  useTutorialPage('boss-manage', { visible: true, ready: character !== undefined && character.error?.kind !== 'characterUnavailable', layout })
}

/**
 * 보스 관리 창의 배선. 보스 스케줄러와 보스 수입이 같은 창을 열어서 읽는 자리를 하나로 둔다. 창을 열 때만 붙인다. 보스 수입 페이지는 보스
 * 스케줄을 읽지 않기 때문이다
 *
 * @example {managing === null ? null : <BossManageHost ocid={managing} onClose={() => setManaging(null)} />}
 */
export function BossManageHost({ ocid, onClose }: { readonly ocid: string; readonly onClose: () => void }) {
  const { characters } = useBossSchedule()
  useBossManageTutorial(characters.find((character) => character.ocid === ocid))
  return <BossManageModal ocid={ocid} source={useBossManageSource(characters)} onClose={onClose} />
}

/** 저장하지 않은 채 하려던 일. 확인 창에서 저장이나 버리기를 고르면 잇는다 */
type Leaving = { readonly kind: 'character'; readonly ocid: string } | { readonly kind: 'page'; readonly href: string } | { readonly kind: 'close' }

/**
 * 보스 관리 페이지의 배선. 창과 같은 값으로 고른 캐릭터의 초안 · 저장을 쓴다. 고른 캐릭터가 목록에 없으면 추적 차례의 첫 캐릭터를 고르고,
 * 저장해도 페이지에 남는다. 바꾼 것이 있는 채로 다른 캐릭터를 고르거나 다른 페이지로 가거나 닫으려 하면 창과 같은 확인 창을 띄운다. 앱 보스
 * 관리 화면이 캐릭터를 바꾸거나 `←` 로 나갈 때 묻는 것과 같다.
 *
 * `/boss/manage` 와, 좁은 폭의 보스 스케줄러 · 보스 수입이 본문 자리에 연 관리 페이지가 쓴다. 뒤의 둘은 `onClose` 를 준다. 그때는 방문 기록을
 * 하나 더해 휴대폰의 뒤로 가기와 제목 줄의 뒤로 단추가 닫는다. 뒤로 가기로 걷힌 방문 기록은 묻는 동안 다시 더한다.
 *
 * @example <BossManagePage chosen={selectedOcid} onChoose={select} onClose={close} />
 */
export function BossManagePage({
  chosen,
  onChoose,
  onClose,
}: {
  /** 고른 캐릭터. 목록에 없으면 첫 캐릭터다 */
  readonly chosen: string | null
  readonly onChoose: (ocid: string) => void
  /** 페이지를 닫는다. 더한 방문 기록은 페이지가 걷는다 */
  readonly onClose?: () => void
}) {
  const faq = useFaqSheet('boss-manage')
  const router = useRouter()
  const { status, characters: storeCharacters, trackedOcids } = useBossSchedule()
  const characters = orderByTracked(storeCharacters, trackedOcids ?? [])
  const source = useBossManageSource(characters)
  const [leaving, setLeaving] = useState<Leaving | null>(null)
  const selectedOcid = characters.some((character) => character.ocid === chosen) ? chosen : (characters[0]?.ocid ?? null)
  const manage = useBossManage(selectedOcid ?? '', source)
  useBossManageTutorial(characters.find((character) => character.ocid === selectedOcid))
  const dirty = useRef(manage.dirty)
  useEffect(() => {
    dirty.current = manage.dirty
  })

  const closable = onClose !== undefined
  const onBack = useCallback(() => {
    if (!dirty.current) {
      onClose?.()
      return
    }
    restorePageEntry()
    setLeaving({ kind: 'close' })
  }, [onClose])
  useBackClosesPage(closable, onBack)
  useLeaveGuard(manage.dirty, (href) => setLeaving({ kind: 'page', href }))

  function select(ocid: string): void {
    if (ocid === selectedOcid) return
    if (manage.dirty) setLeaving({ kind: 'character', ocid })
    else onChoose(ocid)
  }

  function close(): void {
    releasePageEntry()
    onClose?.()
  }

  function go(target: Leaving): void {
    setLeaving(null)
    if (target.kind === 'character') onChoose(target.ocid)
    else if (target.kind === 'close') close()
    else if (closable) {
      releasePageEntry()
      afterPageEntryReleased(() => router.push(target.href))
    } else router.push(target.href)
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
      <BossManageBody faq={faq} state={state} onBack={closable ? () => (manage.dirty ? setLeaving({ kind: 'close' }) : close()) : undefined} />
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
