'use client'

import { RELEASE_NOTE_CATEGORY_LABELS, RELEASE_NOTE_CATEGORY_ORDER } from '@maple-routine/core/constants/release-notes'
import type { ReleaseNote } from '@maple-routine/core/types/release-notes'

import { WebModal } from './WebModal'

/** 버전 하나. 버전 줄 아래에 변경 · 기능 · 개선 · 버그 차례로 묶음을 쌓고, 항목이 없는 묶음은 제목째 감춘다 */
function NoteCard({ note }: { readonly note: ReleaseNote }) {
  return (
    <section className="flex flex-col gap-1.5">
      <div className="flex items-center gap-2 px-1 pb-1">
        <h3 className="min-w-0 flex-1 text-sm font-bold text-text">{note.version}</h3>
        <p className="shrink-0 text-xs text-text-subtle tabular-nums">{note.date}</p>
      </div>
      {RELEASE_NOTE_CATEGORY_ORDER.map((category) => {
        const items = note.items.filter((item) => item.category === category)
        if (items.length === 0) return null
        return (
          <div key={category} className="flex flex-col gap-1 rounded-[10px] bg-field px-3 py-2.5">
            <p className="text-11 font-bold text-text-muted">{RELEASE_NOTE_CATEGORY_LABELS[category]}</p>
            <ul className="flex flex-col gap-2">
              {items.map((item) => (
                <li key={item.text} className="flex gap-2 text-sm text-text">
                  <span aria-hidden="true" className="w-2 shrink-0">
                    ·
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
                    <p>{item.text}</p>
                    {/* 표식은 버전이 아니라 항목에 붙는다. 한 버전에 OTA 로 가는 항목과 스토어가 필요한 항목이 섞이기 때문이다 */}
                    {item.requiresStoreUpdate === true ? (
                      <span className="rounded-full bg-third-tint px-2 py-[3px] text-xs font-semibold text-third-ink">스토어 업데이트 필요</span>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )
      })}
    </section>
  )
}

/**
 * `개발 노트` 창(720). 받은 노트를 받은 차례(최신이 먼저)로 늘어놓는다. 더보기의 행과 footer 가 같은 창을 연다.
 *
 * 앱 화면의 `사용 중` 배지는 없다. 웹은 사용자가 쓰는 앱 버전을 모른다.
 *
 * @example <ReleaseNotesModal notes={RELEASE_NOTES} onClose={close} />
 */
export function ReleaseNotesModal({ notes, onClose }: { readonly notes: readonly ReleaseNote[]; readonly onClose: () => void }) {
  return (
    <WebModal title="개발 노트" width={720} onClose={onClose}>
      <div className="flex flex-col gap-3">
        {notes.map((note) => (
          <NoteCard key={note.version} note={note} />
        ))}
      </div>
    </WebModal>
  )
}
