/**
 * `문의 · 버그 제보` 모달의 브라우저 판. 메일과 카카오톡 오픈채팅 두 칸이고, 칸을 눌러도 다른 앱을 열지 않는다
 */
import type { ReactNode } from 'react'

import { Pressable, View } from '../../native'
import { ExternalLinkIcon, HeadsetIcon, KakaoTalkIcon, MailIcon } from '../../parts/atoms/Icon'
import { IconBadge } from '../../parts/atoms/IconBadge'
import { Text } from '../../parts/atoms/Text'
import { ModalHeader } from '../../parts/molecules/ModalHeader'
import { Modal } from '../../parts/organisms/Modal'

export interface ContactModalProps {
  /** 기기 정보가 든 `mailto:` 주소. 브라우저 판은 열지 않는다 */
  mailUrl: string
  onClose: () => void
}

function noop(): void {}

function ContactCell(props: { icon: ReactNode; label: string; onPress: () => void }): React.JSX.Element {
  return (
    <Pressable role="button" onPress={props.onPress} className="flex-row items-center gap-3 rounded-[10px] bg-card-inset p-3">
      {props.icon}
      <Text className="min-w-0 flex-1 text-sm font-semibold text-text">{props.label}</Text>
      <ExternalLinkIcon className="h-4 w-4 text-text-muted" strokeWidth={2} aria-hidden />
    </Pressable>
  )
}

/**
 * 문의 모달
 * @example <ContactModal mailUrl="mailto:..." onClose={noop} />
 */
export function ContactModal(props: ContactModalProps): React.JSX.Element {
  return (
    <Modal onClose={props.onClose} testId="contact-modal-overlay" align="center">
      <Modal.Card close={{ onPress: props.onClose, testID: 'contact-modal-close' }}>
        <View className="gap-4">
          <View className="pr-6">
            <ModalHeader icon={HeadsetIcon} tone="primary" title="문의 · 버그 제보" />
          </View>
          <View className="gap-1.5">
            <ContactCell label="메일" icon={<IconBadge icon={MailIcon} size={32} />} onPress={noop} />
            <ContactCell label="카카오톡 오픈채팅" icon={<KakaoTalkIcon size={32} />} onPress={noop} />
          </View>
        </View>
      </Modal.Card>
    </Modal>
  )
}
