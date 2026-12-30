'use client'

import { useAuthStore } from '@maple-routine/core/features/auth/store'
import type { CharacterManageController } from '@maple-routine/core/features/character-manage/use-character-manage'
import { MAINTENANCE_CHARACTER_TEXT } from '@maple-routine/core/features/nexon-maintenance/copy'
import { useNexonMaintenanceStore } from '@maple-routine/core/features/nexon-maintenance/store'
import { formatRosterError, formatStaleRosterError } from '@maple-routine/core/features/schedule-sync/format'
import { AlertTriangle, GripVertical, Plus, Star, X } from 'lucide-react'
import { useState, type ReactNode } from 'react'

import { MapleLeaf } from '../atoms/icons'
import { Spinner } from '../atoms/Spinner'
import { CharacterRow } from '../molecules/CharacterRow'
import { ErrorState } from '../molecules/ErrorState'
import { AccountSelect } from './AccountSelect'

const ROW_CLASS = 'flex w-full items-center gap-2 rounded-[10px] bg-panel py-1 pr-1 pl-2'

/** 기다리는 자리. 콜드 캐시에서 캐릭터 수만큼 부르느라 길어서 무엇을 기다리는지 글로 말한다 */
function Waiting({ label }: { readonly label: string }) {
  return (
    <div role="status" aria-busy="true" className="flex min-h-[120px] flex-col items-center justify-center gap-3">
      <Spinner size={32} />
      <p className="text-center text-sm text-text-muted">{label}</p>
    </div>
  )
}

function Notice({ children }: { readonly children: ReactNode }) {
  return <p className="flex min-h-[80px] items-center justify-center px-4 text-center text-sm text-text-muted">{children}</p>
}

/** 받아 둔 후보는 그대로 두고 다시 받기만 실패했을 때의 줄 */
function StaleBanner({ message, action }: { readonly message: string; readonly action?: { readonly label: string; readonly onClick: () => void } }) {
  return (
    <div role="alert" className="flex items-center gap-2 rounded-[10px] bg-rise-soft px-3 py-2.5">
      <AlertTriangle size={16} strokeWidth={2} className="shrink-0 text-rise" aria-hidden="true" />
      <p className="min-w-0 flex-1 text-xs text-text">{message}</p>
      {action === undefined ? null : (
        <button type="button" onClick={action.onClick} className="shrink-0 text-xs font-semibold text-accent-ink">
          {action.label}
        </button>
      )}
    </div>
  )
}

/** 후보 줄을 그릴 수 없는 때에 그 자리에 서는 것. 보이는 후보가 있으면 실패해도 지우지 않는다 */
function CandidateNotice({ manage }: { readonly manage: CharacterManageController }) {
  if (manage.candidates.length > 0) {
    const stale = manage.rosterError === null ? null : formatStaleRosterError(manage.rosterError, 'characterSetup')
    if (stale === null) return null
    return (
      <StaleBanner
        message={stale.message}
        action={stale.action === undefined ? undefined : { label: stale.action.label, onClick: manage.retryRoster }}
      />
    )
  }
  if (manage.isRosterLoading) return <Waiting label="캐릭터 목록을 불러오고 있어요" />
  if (manage.rosterError !== null) {
    const copy = formatRosterError(manage.rosterError, 'characterSetup')
    return (
      <ErrorState
        title={copy.title}
        description={copy.description}
        action={copy.action === undefined ? undefined : { label: copy.action.label, onClick: manage.retryRoster }}
      />
    )
  }
  // 받아 둔 후보를 모두 골랐다. 조회가 끝나기 전이나 실패한 때 이 말을 하면 새로 만든 캐릭터가 없는 것으로 읽힌다.
  if (manage.selectableCount > 0) return <Notice>표시할 캐릭터가 없어요</Notice>
  return <Notice>이 메이플 ID 의 캐릭터는 모두 조회할 수 없어요</Notice>
}

/** 메이플 ID 를 하나도 받지 못한 넥슨 로그인 · API 키. 두 열 대신 이 안내 하나가 선다 */
function NoAccounts({ manage, onBackToSignIn }: { readonly manage: CharacterManageController; readonly onBackToSignIn: () => void }) {
  const login = manage.accountsCredentialType === 'login'
  const action = login
    ? {
        label: '다른 넥슨 ID 로 로그인',
        onClick: () =>
          void useAuthStore
            .getState()
            .leaveEmptyNexonLogin()
            .then((left) => (left ? manage.retryAccounts() : onBackToSignIn())),
      }
    : // 이 키로는 앞으로 갈 수 없다는 것을 알리는 길이 이것 하나다. 확인을 누르면 로그인으로 돌아간다.
      { label: 'API 키 다시 입력', onClick: () => useAuthStore.getState().noticeApiKeyIssue('invalid') }
  return (
    <div className="flex min-h-[280px] flex-1 flex-col items-center justify-center gap-4">
      <span className="flex size-16 items-center justify-center rounded-full bg-accent-soft text-accent">
        <MapleLeaf size={30} />
      </span>
      <div className="flex flex-col items-center gap-1">
        <p className="text-center text-sm font-bold text-text">조회되는 캐릭터가 없어요</p>
        <p className="max-w-[220px] text-center text-xs text-text-muted">
          {login ? '이 넥슨 ID 에 연결된 메이플 ID 를 찾지 못했어요' : '이 API 키에 연결된 메이플 ID 를 찾지 못했어요'}
        </p>
      </div>
      <button type="button" onClick={action.onClick} className="rounded-full bg-accent px-4 py-2 text-xs font-semibold text-on-accent">
        {action.label}
      </button>
    </div>
  )
}

/** 선택된 캐릭터 칸. 손잡이를 끌거나 손잡이에서 위 · 아래 화살표로 순서를 바꾼다. 칸 전체가 구른다 */
function SelectedCard({ manage }: { readonly manage: CharacterManageController }) {
  const [dragging, setDragging] = useState<number | null>(null)
  const maintenance = useNexonMaintenanceStore((state) => state.active)
  const views = manage.selectedViews
  return (
    <section
      aria-label="선택된 캐릭터"
      className="flex min-w-0 flex-1 flex-col gap-1.5 overflow-y-auto rounded-[14px] bg-field px-1.5 pb-2 phone:flex-none phone:overflow-visible"
    >
      <div className="flex items-center justify-between px-2.5 pt-3 pb-[5px]">
        <h3 className="text-sm font-bold text-text">선택된 캐릭터</h3>
        <span className="text-xs font-bold text-accent-ink">{manage.selectedOcids.length}개</span>
      </div>
      {/* 조회 불가 캐릭터는 점검이 끝나도 얼굴이 채워지지 않아 세지 않는다. */}
      {maintenance && views.some((view) => view.imageUrl === null && !view.unavailable) ? (
        <p className="px-2.5 text-xs text-text-muted">{MAINTENANCE_CHARACTER_TEXT}</p>
      ) : null}
      <ul className="flex flex-col gap-1.5">
        {views.map((view, index) => {
          const isRepresentative = manage.representativeOcid === view.ocid
          return (
            <li
              key={view.ocid}
              draggable
              onDragStart={(event) => {
                event.dataTransfer.effectAllowed = 'move'
                setDragging(index)
              }}
              onDragOver={(event) => {
                if (dragging === null) return
                event.preventDefault()
                if (dragging === index) return
                // 끄는 동안 자리를 바로 바꿔 놓을 곳을 보인다.
                manage.moveCharacter(dragging, index)
                setDragging(index)
              }}
              onDragEnd={() => setDragging(null)}
              className={`${ROW_CLASS} ${dragging === index ? 'opacity-60' : ''}`}
            >
              <CharacterRow
                name={view.name}
                level={view.level}
                jobClass={view.jobClass}
                worldKey={view.worldKey}
                imageUrl={view.imageUrl}
                unavailable={view.unavailable}
                leading={
                  <button
                    type="button"
                    aria-label={`${view.name} 순서 변경`}
                    onKeyDown={(event) => {
                      const to = event.key === 'ArrowUp' ? index - 1 : event.key === 'ArrowDown' ? index + 1 : null
                      if (to === null || to < 0 || to >= views.length) return
                      event.preventDefault()
                      manage.moveCharacter(index, to)
                    }}
                    className="shrink-0 cursor-grab px-0.5 py-2 text-text-subtle active:cursor-grabbing"
                  >
                    <GripVertical size={18} strokeWidth={2} aria-hidden="true" />
                  </button>
                }
                trailing={
                  <span className="flex shrink-0 items-center">
                    <button
                      type="button"
                      aria-label={`${view.name} 대표 캐릭터`}
                      aria-pressed={isRepresentative}
                      onClick={() => manage.setRepresentative(view.ocid)}
                      // 하나를 고르면 나머지는 흐린다. 끄는 것이 아니라 톤만 낮춘다.
                      className={`flex h-11 w-10 items-center justify-center ${
                        manage.representativeOcid !== null && !isRepresentative ? 'opacity-40' : ''
                      }`}
                    >
                      <Star
                        size={20}
                        strokeWidth={1.5}
                        className={isRepresentative ? 'fill-accent-ink text-accent-ink' : 'text-text-muted'}
                        aria-hidden="true"
                      />
                    </button>
                    <button
                      type="button"
                      aria-label={`${view.name} 선택 해제`}
                      onClick={() => manage.removeCharacter(view.ocid)}
                      className="flex h-11 w-10 items-center justify-center text-text-muted"
                    >
                      <X size={20} strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </span>
                }
              />
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/**
 * 캐릭터 추가 칸. 메이플 ID 를 고르고, 그 ID 의 아직 고르지 않은 캐릭터를 누르면 왼쪽으로 옮긴다. 메이플 ID 고르개 아래만 구른다. 고르개가
 * 스크롤 상자에 들면 고르개 얼굴의 머리가 칸 위 끝에서 잘린다.
 */
function AddCard({ manage }: { readonly manage: CharacterManageController }) {
  return (
    <section aria-label="캐릭터 추가" className="flex min-w-0 flex-1 flex-col gap-2 rounded-[14px] bg-field pt-3 pb-2 phone:flex-none">
      {manage.isAccountsLoading && manage.accounts.length === 0 ? (
        <div className="px-3">
          <Waiting label="메이플 ID 를 불러오고 있어요" />
        </div>
      ) : manage.accounts.length === 0 ? (
        <div className="px-3">
          <AccountsError manage={manage} />
        </div>
      ) : (
        <>
          {manage.selectedAccountId === null ? null : (
            <div className="shrink-0 px-3">
              <AccountSelect
                accounts={manage.accounts}
                groupOf={manage.accountGroups}
                selectedAccountId={manage.selectedAccountId}
                portraitByAccountId={manage.portraitByAccountId}
                inactiveMapleIds={manage.inactiveMapleIds}
                onSelect={manage.selectAccount}
              />
            </div>
          )}
          <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-3 phone:flex-none phone:overflow-visible">
            <h3 className="px-1 pt-1.5 text-sm font-bold text-text">캐릭터 추가</h3>
            <CandidateNotice manage={manage} />
            {manage.candidates.length === 0 ? null : (
              <ul className="flex flex-col gap-1.5">
                {manage.candidates.map((entry) => (
                  <li key={entry.ocid}>
                    {/* 누르는 것은 줄 전체다. 더하기는 표시일 뿐이다. */}
                    <button
                      type="button"
                      aria-label={`${entry.name} 추가`}
                      onClick={() => manage.addCharacter(entry.ocid)}
                      className={`${ROW_CLASS} hover:bg-hover`}
                    >
                      <CharacterRow
                        name={entry.name}
                        level={entry.level}
                        jobClass={entry.jobClass}
                        worldKey={entry.worldKey}
                        imageUrl={entry.imageUrl}
                        trailing={<Plus size={20} strokeWidth={2} className="mx-1 shrink-0 text-text-muted" aria-hidden="true" />}
                      />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </section>
  )
}

function AccountsError({ manage }: { readonly manage: CharacterManageController }) {
  // 계정 목록 실패도 후보 실패와 같은 말을 쓴다. 사용자에게는 목록을 못 불러왔다는 한 가지다.
  const copy = formatRosterError(manage.accountsError ?? { kind: 'network' }, 'characterSetup')
  return (
    <ErrorState
      title={copy.title}
      description={copy.description}
      action={copy.action === undefined ? undefined : { label: copy.action.label, onClick: manage.retryAccounts }}
    />
  )
}

/**
 * 캐릭터 설정 창의 본문. 앱의 `CharacterManageBody` 를 넓은 창에 맞게 두 열로 놓았다. 왼쪽은 고른 캐릭터(순서 · 대표 · 빼기), 오른쪽은
 * 메이플 ID 고르개와 더할 후보다. 상태와 규칙은 앱과 같은 `useCharacterManage` 가 든다.
 *
 * 대기와 실패는 오른쪽에만 그린다. 왼쪽은 기기에 둔 값으로 그려 메이플 ID 를 바꿔도 흔들리지 않는다. 창이 높이를 정해 두고 두 칸이
 * 따로 구르므로, 본문은 창의 남은 높이를 채운다.
 *
 * 좁은 폭에서는 앱처럼 두 칸을 위아래 한 열로 놓고(고른 캐릭터가 위) 본문이 함께 구른다. 두 칸을 나란히 두기에는 폭이 모자란다.
 *
 * @example <CharacterSetupColumns manage={manage} onBackToSignIn={back} />
 */
export function CharacterSetupColumns({
  manage,
  onBackToSignIn,
}: {
  readonly manage: CharacterManageController
  /** 빈 넥슨 로그인을 떼고 남은 수단이 없을 때 */
  readonly onBackToSignIn: () => void
}) {
  if (!manage.isAccountsLoading && manage.accountsError === null && manage.accounts.length === 0) {
    return <NoAccounts manage={manage} onBackToSignIn={onBackToSignIn} />
  }
  return (
    <div className="flex min-h-0 flex-1 items-stretch gap-3 phone:-mr-4 phone:flex-col phone:overflow-y-auto phone:pt-1 phone:pr-4">
      <SelectedCard manage={manage} />
      <AddCard manage={manage} />
    </div>
  )
}
