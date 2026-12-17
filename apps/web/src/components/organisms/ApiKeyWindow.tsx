'use client'

import { KeyRound } from 'lucide-react'
import { useId, type ReactNode } from 'react'

import { IconBadge } from '../atoms/IconBadge'
import { IconButton } from '../atoms/IconButton'
import { ModalFrame } from './ModalFrame'

/**
 * 쓰는 중에 키를 넣는 480 창. 호출 한도 알림의 `다른 키 입력`(`다른 API 키로 바꾸기`)과 계정 관리의 `API 키 추가` · `API 키 변경` 이
 * 연다. 앱의 `ApiKeySheet` 의 같은 쓰임과 같다. 로그인을 마친 뒤의 자리라 `일부 기능 제한` 배지가 없다.
 *
 * @example
 * <ApiKeyWindow title={API_KEY_FORM_TITLES.replace} form={<ApiKeyForm submitting={busy} onSubmit={replace} />} onClose={close} />
 */
export function ApiKeyWindow({ title, form, onClose }: { readonly title: string; readonly form: ReactNode; readonly onClose: () => void }) {
  const titleId = useId()
  return (
    <ModalFrame width={480} labelledBy={titleId} onClose={onClose} className="gap-4 rounded-[28px] p-[22px]">
      <div className="flex h-8 items-center gap-2.5">
        <IconBadge icon={KeyRound} tone="accent" size={32} />
        <h2 id={titleId} className="min-w-0 flex-1 text-base font-bold text-text">
          {title}
        </h2>
        <IconButton label="닫기" icon="x" onClick={onClose} />
      </div>
      {form}
    </ModalFrame>
  )
}
