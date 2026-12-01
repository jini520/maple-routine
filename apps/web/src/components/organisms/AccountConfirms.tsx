'use client'

import { DELETE_ACCOUNT_CONFIRM_NOTE, SIGN_OUT_CONFIRM_NOTE } from '@maple-routine/core/features/settings/account-copy'
import {
  CACHE_DATA_CLEAR_WARNING,
  cacheDataGroupsOf,
  NO_CACHE_DATA_SELECTED,
} from '@maple-routine/core/features/settings/cache-data-groups'
import type { CacheDataCounts, CacheDataSelection } from '@maple-routine/core/storage/cache-data'
import { AlertTriangle } from 'lucide-react'
import { useState } from 'react'

import { CheckBox } from '../atoms/CheckBox'
import { ModalActions } from '../molecules/ModalActions'
import { NoticeModal } from './NoticeModal'
import { WebModal } from './WebModal'

/**
 * 로그아웃 확인(400). 주 버튼이 로그아웃이다. 다시 로그인하면 되돌릴 수 있어 계정 삭제처럼 `취소` 를 앞세우지 않는다.
 *
 * @example <SignOutConfirm busy={signingOut} onConfirm={signOut} onClose={backToAbout} />
 */
export function SignOutConfirm({
  busy,
  onConfirm,
  onClose,
}: {
  readonly busy: boolean
  readonly onConfirm: () => void
  readonly onClose: () => void
}) {
  return (
    <NoticeModal
      title="로그아웃할까요?"
      description={SIGN_OUT_CONFIRM_NOTE}
      action={{ label: '로그아웃', onClick: onConfirm, busy }}
      onClose={busy ? undefined : onClose}
    />
  )
}

/**
 * 계정 삭제 확인(400). 되돌릴 수 없어 주 버튼이 `취소` 이고 삭제는 아래 빨간 글자다. 안전한 쪽을 채운 버튼이 가리키게 하려는 것이다.
 *
 * @example <DeleteAccountConfirm busy={deleting} onConfirm={deleteAccount} onClose={backToAbout} />
 */
export function DeleteAccountConfirm({
  busy,
  onConfirm,
  onClose,
}: {
  readonly busy: boolean
  readonly onConfirm: () => void
  readonly onClose: () => void
}) {
  return (
    <NoticeModal
      icon={AlertTriangle}
      tone="rise"
      title="계정을 삭제할까요?"
      description={DELETE_ACCOUNT_CONFIRM_NOTE}
      action={{ label: '취소', onClick: onClose, disabled: busy }}
      secondary={{ label: '계정 삭제', onClick: onConfirm, danger: true, busy }}
      onClose={busy ? undefined : onClose}
    />
  )
}

/**
 * `데이터 삭제` 창(480). 지울 칸 다섯을 고르고 `삭제` 한다. 칸의 이름 · 건수 · 설명은 앱 확인 창과 같은 core 문구다.
 *
 * 처음에는 아무것도 고르지 않는다. 열고 바로 누른 한 번에 아무것도 지워지지 않게 하려는 것이다. 지운 것은 되살릴 수 없어 주 버튼이
 * `취소` 이고 `삭제` 는 아래 빨간 글자다. 지우는 동안에는 닫히지 않는다.
 *
 * @param counts 그룹마다 지울 건수. 세기 전이면 `null` 이고 숫자 자리에 `-` 를 둔다
 * @example <ClearDataModal counts={counts} busy={clearing} onConfirm={clear} onClose={backToAbout} />
 */
export function ClearDataModal({
  counts,
  busy,
  onConfirm,
  onClose,
}: {
  readonly counts: CacheDataCounts | null
  readonly busy: boolean
  readonly onConfirm: (selection: CacheDataSelection) => void
  readonly onClose: () => void
}) {
  const [selection, setSelection] = useState<CacheDataSelection>(NO_CACHE_DATA_SELECTED)
  const hasSelection = Object.values(selection).some(Boolean)
  const close = () => {
    if (!busy) onClose()
  }

  return (
    <WebModal
      title="데이터를 삭제할까요?"
      width={480}
      onClose={close}
      footer={
        <ModalActions
          action={{ label: '취소', onClick: close, disabled: busy }}
          secondary={{ label: '삭제', onClick: () => onConfirm(selection), danger: true, busy, disabled: !hasSelection }}
        />
      }
    >
      <div className="flex flex-col gap-1.5">
        {cacheDataGroupsOf(counts).map((group) => (
          <button
            key={group.id}
            type="button"
            role="checkbox"
            aria-checked={selection[group.id]}
            disabled={busy}
            onClick={() => setSelection((current) => ({ ...current, [group.id]: !current[group.id] }))}
            className="flex items-start gap-2.5 rounded-[10px] bg-field px-3 py-2.5 text-left enabled:hover:bg-hover disabled:cursor-default disabled:opacity-50"
          >
            <span className="mt-px">
              <CheckBox checked={selection[group.id]} />
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="flex items-center gap-2">
                <span className="text-sm font-bold text-text">{group.label}</span>
                {group.count === undefined ? null : (
                  <span className="shrink-0 text-xs font-bold text-text tabular-nums">{group.count}</span>
                )}
              </span>
              <span className="text-xs text-text-muted">{group.detail}</span>
            </span>
          </button>
        ))}
        <p className="text-xs text-rise">{CACHE_DATA_CLEAR_WARNING}</p>
      </div>
    </WebModal>
  )
}
