'use client'

import { OPEN_CHAT_WEB_URL } from '@maple-routine/core/constants/links'
import { contactMailUrl } from '@maple-routine/core/lib/contact-mail'
import { Mail } from 'lucide-react'
import type { ReactNode } from 'react'

import { IconBadge } from '../atoms/IconBadge'
import { KakaoTalkIcon } from '../atoms/icons'
import { WebModal } from './WebModal'

/** 창 안의 칸 하나. 누르면 창을 닫고 그쪽으로 나간다 */
function ContactCell({
  href,
  newTab,
  icon,
  label,
  onClose,
}: {
  readonly href: string
  readonly newTab: boolean
  readonly icon: ReactNode
  readonly label: string
  readonly onClose: () => void
}) {
  return (
    <a
      href={href}
      target={newTab ? '_blank' : undefined}
      rel={newTab ? 'noopener noreferrer' : undefined}
      onClick={onClose}
      className="flex items-center gap-3 rounded-[10px] bg-field p-3 hover:bg-hover"
    >
      {icon}
      <span className="min-w-0 flex-1 truncate text-sm font-bold text-text">{label}</span>
    </a>
  )
}

/**
 * `문의 · 버그 제보` 창(480). 메일과 카카오톡 오픈채팅 두 칸이다. 칸을 누르는 것이 곧 고르는 것이라 버튼 줄이 없고, 고르면 창을 닫는다.
 *
 * 메일은 앱과 같은 제목 · 본문의 `mailto:` 이고, 본문 끝 줄만 기기 정보 대신 받은 `deviceLine` 이다. 오픈채팅은 방의 웹 주소를 새 탭으로
 * 연다. 웹에는 카카오톡 앱으로 바로 가는 주소가 없다.
 *
 * @example <ContactModal deviceLine={`웹 / ${navigator.userAgent}`} onClose={close} />
 */
export function ContactModal({ deviceLine, onClose }: { readonly deviceLine: string; readonly onClose: () => void }) {
  return (
    <WebModal title="문의 · 버그 제보" width={480} onClose={onClose}>
      <div className="flex flex-col gap-1.5">
        <ContactCell href={contactMailUrl(deviceLine)} newTab={false} icon={<IconBadge icon={Mail} tone="accent" size={32} />} label="메일" onClose={onClose} />
        <ContactCell href={OPEN_CHAT_WEB_URL} newTab icon={<KakaoTalkIcon size={32} />} label="카카오톡 오픈채팅" onClose={onClose} />
      </div>
    </WebModal>
  )
}
