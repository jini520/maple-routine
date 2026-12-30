'use client'

import { TUTORIAL_LIST, type TutorialPage } from '@maple-routine/core/features/tutorial/steps'

import { SettingsRow } from '../molecules/SettingsRow'
import { WebModal } from './WebModal'

/**
 * `튜토리얼 다시 보기` 창(480). 이름을 누르면 그 튜토리얼을 재생하므로 버튼 줄이 없다.
 *
 * @example <TutorialListModal onSelect={play} onClose={() => setTutorialsOpen(false)} />
 */
export function TutorialListModal({ onSelect, onClose }: { readonly onSelect: (page: TutorialPage) => void; readonly onClose: () => void }) {
  return (
    <WebModal title="튜토리얼 다시 보기" width={480} onClose={onClose}>
      <div className="flex flex-col gap-1.5">
        {TUTORIAL_LIST.map(({ page, label }) => (
          <SettingsRow key={page} label={label} kind="chevron" onClick={() => onSelect(page)} />
        ))}
      </div>
    </WebModal>
  )
}
