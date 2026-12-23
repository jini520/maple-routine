'use client'

import type { FaqSheetContent } from '@maple-routine/core/types/faq'
import { ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'

import { useFrame } from '../../frame/use-frame'
import { Button } from '../atoms/Button'
import { CharacterRail } from '../organisms/CharacterRail'
import { PageTitleRow } from '../organisms/PageTitleRow'
import { CharacterCardHead, type CharacterCardHeadView } from '../organisms/ScheduleCard'
import { BossLoading, BossNoCharacters } from './BossSchedulerBody'

/** 왼쪽 캐릭터 카드 하나 */
export interface BossManageCharacterView extends CharacterCardHeadView {
  readonly ocid: string
}

/**
 * 본문의 상태.
 *
 * - `loading`: 추적 목록이나 첫 조회를 기다리는 동안
 * - `no-characters`: 추적 캐릭터가 없다
 * - `ready`: 왼쪽 캐릭터 카드와 고른 캐릭터의 관리 판. 첫 조회가 실패해 그릴 캐릭터가 없으면 카드도 판도 없다. 실패는 토스트가 알린다
 */
export type BossManagePageState =
  | { readonly kind: 'loading' }
  | { readonly kind: 'no-characters' }
  | {
      readonly kind: 'ready'
      readonly characters: readonly BossManageCharacterView[]
      readonly selectedOcid: string | null
      readonly onSelect: (ocid: string) => void
      /** 관리 판의 대상 줄과 목록(`BossManageContent`) */
      readonly panel: ReactNode
      readonly save: { readonly canSave: boolean; readonly saving: boolean; readonly onSave: () => void }
    }

/** 왼쪽 캐릭터 카드. 보스 수입 레일 카드와 같은 판 · 높이 · 고른 바탕 · 셰브런이고, 안은 스케줄러 판 머리다 */
function CharacterCard({
  character,
  selected,
  onSelect,
}: {
  readonly character: BossManageCharacterView
  readonly selected: boolean
  readonly onSelect: () => void
}) {
  return (
    <li className={`relative flex min-h-[70px] items-center gap-2.5 rounded-[16px] px-[13px] py-3 ${selected ? 'bg-accent-soft' : 'bg-panel hover:bg-hover'}`}>
      <button
        type="button"
        aria-label={`${character.name} 보스 관리`}
        aria-pressed={selected}
        onClick={onSelect}
        className="absolute inset-0 rounded-[inherit]"
      />
      <span className="pointer-events-none relative min-w-0 flex-1">
        <CharacterCardHead {...character} />
      </span>
      <ChevronRight size={18} strokeWidth={2} aria-hidden="true" className="pointer-events-none relative shrink-0 text-text-muted" />
    </li>
  )
}

type ReadyState = Extract<BossManagePageState, { readonly kind: 'ready' }>

/**
 * 좁음 · 중간 폭의 본문. 앱 보스 관리 화면처럼 링 없는 초상화 레일에서 캐릭터를 고르고, 그 아래 판에 고른 캐릭터의 목록을 둔다. 중간 폭은
 * 판 안 바닥에 `저장` 을 두고, 좁은 폭은 화면 아래에 붙인다. 폭 820 에서 왼쪽 360 열을 두면 오른쪽 판에 보스 줄 두 열이 들지 않는다.
 */
function RailBody({ state, phone }: { readonly state: ReadyState; readonly phone: boolean }) {
  const save = (
    <Button variant="primary" disabled={!state.save.canSave} busy={state.save.saving} onClick={state.save.onSave} className={phone ? 'h-[52px] w-full' : 'w-full'}>
      저장
    </Button>
  )
  return (
    <>
      <CharacterRail
        label="캐릭터"
        entries={state.characters.map((character) => ({
          key: character.ocid,
          name: character.name,
          level: character.level,
          imageUrl: character.imageUrl,
          unavailable: character.unavailable,
          rings: [],
        }))}
        selectedKey={state.selectedOcid}
        onSelect={state.onSelect}
      />
      {state.selectedOcid === null ? null : (
        <section className={`flex min-w-0 flex-col gap-4 rounded-[24px] bg-panel ${phone ? 'p-4' : 'p-[22px]'}`}>
          {state.panel}
          {phone ? null : save}
        </section>
      )}
      {phone && state.selectedOcid !== null ? (
        <div
          data-bottom-dock="save"
          className="fixed inset-x-0 bottom-0 z-20 flex flex-col bg-bg pt-3 pr-[calc(1rem+var(--scrollbar-gap))] pb-4 pl-4 shadow-[0_-6px_16px_rgba(0,0,0,0.08)]"
        >
          {save}
        </div>
      ) : null}
    </>
  )
}

/**
 * 보스 관리 페이지 본문. 앱의 `BossManageScreen` 과 같은 목록 · 초안 · 저장이다. 앱은 레일에서 캐릭터를 고르지만, 웹은 보스 수입처럼 왼쪽
 * 360 에 캐릭터 카드를 쌓고 오른쪽 판에 고른 캐릭터의 목록과 바닥 `저장` 을 둔다. 좁음 · 중간 폭은 앱처럼 위에 링 없는 초상화 레일을 둔다.
 *
 * 좁은 폭의 보스 스케줄러 · 보스 수입에서 연 관리 페이지도 이 본문이다. 그때는 제목 줄 앞에 `‹`(`onBack`)가 선다.
 *
 * @example <BossManageBody faq={faq} state={{ kind: 'ready', characters, selectedOcid, onSelect, panel: <BossManageContent … />, save }} />
 */
export function BossManageBody({
  faq,
  state,
  onBack,
}: {
  readonly faq: FaqSheetContent | null
  readonly state: BossManagePageState
  /** 제목 줄 앞의 `‹`. 다른 페이지 위에 연 관리 페이지만 준다 */
  readonly onBack?: () => void
}) {
  const frame = useFrame()
  return (
    <div className="flex flex-col gap-4 phone:px-4">
      <PageTitleRow title="보스 관리" faq={faq} onBack={onBack} />
      {state.kind === 'loading' ? <BossLoading /> : null}
      {state.kind === 'no-characters' ? <BossNoCharacters /> : null}
      {state.kind === 'ready' && frame !== 'wide' ? <RailBody state={state} phone={frame === 'phone'} /> : null}
      {state.kind === 'ready' && frame === 'wide' ? (
        <div className="flex items-start gap-4">
          <ul aria-label="캐릭터" className="flex w-[360px] shrink-0 flex-col gap-2.5">
            {state.characters.map((character) => (
              <CharacterCard
                key={character.ocid}
                character={character}
                selected={character.ocid === state.selectedOcid}
                onSelect={() => state.onSelect(character.ocid)}
              />
            ))}
          </ul>
          {state.selectedOcid === null ? null : (
            <section className="flex min-w-0 flex-1 flex-col gap-4 rounded-[24px] bg-panel p-[22px]">
              {state.panel}
              <Button variant="primary" disabled={!state.save.canSave} busy={state.save.saving} onClick={state.save.onSave} className="w-full">
                저장
              </Button>
            </section>
          )}
        </div>
      ) : null}
    </div>
  )
}
