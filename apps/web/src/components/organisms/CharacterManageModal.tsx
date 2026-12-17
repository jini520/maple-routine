'use client'

import type { CharacterManageController } from '@maple-routine/core/features/character-manage/use-character-manage'
import type { FaqSheetContent } from '@maple-routine/core/types/faq'
import { useState } from 'react'

import { ModalActions } from '../molecules/ModalActions'
import { CharacterSetupColumns } from './CharacterSetupColumns'
import { FaqModal } from './FaqModal'
import { WebModal } from './WebModal'

/**
 * 설정의 캐릭터 관리 720 창. 두 열은 온보딩 캐릭터 설정 창과 같은 `CharacterSetupColumns` 다. 앱도 온보딩과 캐릭터 관리가 같은 본문을
 * 쓴다. 바닥 `저장` 은 바꾼 것이 없거나 고른 캐릭터가 없으면 꺼진다. 한 캐릭터도 없으면 스케줄러가 빈다.
 *
 * 메이플 ID 가 하나도 없는 넥슨 로그인을 떼고 남은 수단이 없으면 로그아웃이라 셸이 로그인 창을 세운다. 이 창은 닫기만 한다.
 *
 * @example <CharacterManageModal manage={manage} faq={faq} onSave={save} onClose={close} />
 */
export function CharacterManageModal({
  manage,
  faq,
  onSave,
  onClose,
}: {
  readonly manage: CharacterManageController
  readonly faq: FaqSheetContent | null
  readonly onSave: () => void
  readonly onClose: () => void
}) {
  const [faqOpen, setFaqOpen] = useState(false)
  return (
    <>
      <WebModal
        title="캐릭터 관리"
        width={720}
        onClose={onClose}
        onOpenFaq={faq === null ? undefined : () => setFaqOpen(true)}
        footer={
          <ModalActions action={{ label: '저장', onClick: onSave, disabled: !manage.isDirty || manage.selectedOcids.length === 0 }} />
        }
      >
        <CharacterSetupColumns manage={manage} onBackToSignIn={onClose} />
      </WebModal>
      {faq !== null && faqOpen ? <FaqModal faq={faq} onClose={() => setFaqOpen(false)} /> : null}
    </>
  )
}
