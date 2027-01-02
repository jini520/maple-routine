'use client'

import { worldLeapCopyOf } from '@maple-routine/core/features/character-manage/copy'
import type { WorldLeapNotice } from '@maple-routine/core/features/character-manage/world-leap'
import { worldNameOf } from '@maple-routine/core/lib/world/worlds'
import { ArrowRight } from 'lucide-react'

import { CharacterFace } from '../molecules/CharacterFace'
import { NoticeModal } from './NoticeModal'

const CELL_CLASS = 'rounded-[10px] bg-field px-3 py-2.5'

/** `옛 월드 → 새 월드` 한 줄. 이름 아래에 설 때는 한 단계 작다 */
function WorldsLine({ notice: { from, to }, small = false }: { readonly notice: WorldLeapNotice; readonly small?: boolean }) {
  return (
    <span className={`flex items-center ${small ? 'gap-1.5 text-xs' : 'gap-2 text-sm'}`}>
      <span className="text-text-muted">{worldNameOf(from.worldKey, from.world ?? '')}</span>
      <ArrowRight size={small ? 12 : 14} className="text-text-muted" aria-hidden="true" />
      <span className="font-semibold text-text">{worldNameOf(to.worldKey, to.world)}</span>
    </span>
  )
}

/**
 * 월드를 옮긴 것으로 보이는 캐릭터를 관리 목록에서 바꿀지 묻는 창. 앱의 `WorldLeapNoticeModal` 과 같은 글 · 같은 줄이다.
 *
 * 1캐릭터는 이름이 제목에 있어 월드 한 줄만 둔다. 2캐릭터부터는 어느 캐릭터의 월드인지 얼굴과 이름을 함께 둔다.
 *
 * @example <WorldLeapNoticeModal notices={notices} busy={saving} onConfirm={confirm} onClose={dismiss} />
 */
export function WorldLeapNoticeModal({
  notices,
  busy,
  onConfirm,
  onClose,
}: {
  /** 창에 설 캐릭터. 하나 이상 */
  readonly notices: readonly WorldLeapNotice[]
  /** 서버의 답을 기다리는가. 그동안 닫히지 않는다 */
  readonly busy: boolean
  readonly onConfirm: () => void
  readonly onClose: () => void
}) {
  const copy = worldLeapCopyOf(notices)
  return (
    <NoticeModal
      icon={ArrowRight}
      tone="accent"
      title={copy.title}
      description={copy.description}
      content={
        <div className="mt-2 flex flex-col gap-1.5">
          {notices.length === 1 ? (
            <div className={CELL_CLASS}>
              <WorldsLine notice={notices[0]!} />
            </div>
          ) : (
            notices.map((notice) => (
              <div key={notice.from.ocid} className={`flex items-center gap-2.5 ${CELL_CLASS}`}>
                <CharacterFace imageUrl={notice.from.imageUrl} name={notice.from.name} overFrame mirrored />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-sm font-semibold text-text">{notice.from.name}</span>
                  <WorldsLine notice={notice} small />
                </span>
              </div>
            ))
          )}
        </div>
      }
      action={{ label: copy.action, onClick: onConfirm, busy }}
      onClose={busy ? undefined : onClose}
    />
  )
}
