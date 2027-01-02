/**
 * `문의 · 버그 제보` 모달. 메일과 카카오톡 오픈채팅 중 하나를 고르면 그 앱으로 보낸다.
 *
 * 버튼 줄이 없다. 칸을 누르는 것이 곧 고르는 것이라 확인할 것이 없고, 오른쪽 위 X 나 바깥을 누르면 닫힌다.
 */
import type { ReactNode } from 'react'
import { Linking, Platform, Pressable, View } from 'react-native'

import { ExternalLinkIcon, HeadsetIcon, IconBadge, KakaoTalkIcon, MailIcon, Text } from '../../components/atoms'
import { ModalHeader } from '../../components/molecules/ModalHeader/ModalHeader'
import { Modal } from '../../components/organisms/Modal/Modal'
import { useRunningAppVersion } from '@maple-routine/core/features/live-update/use-running-app-version'
import { useToastStore } from '@maple-routine/core/features/toast/store'
import { contactDeviceLine, contactDeviceOf, contactMailUrl } from '@maple-routine/core/lib/contact-mail'
import { openContactOpenChat } from './contact-open-chat'

export interface ContactModalProps {
  onClose: () => void
}

function ContactCell(props: { icon: ReactNode; label: string; onPress: () => void }): React.JSX.Element {
  return (
    <Pressable
      role="button"
      onPress={props.onPress}
      className="flex-row items-center gap-3 rounded-[10px] bg-card-inset p-3"
    >
      {props.icon}
      <Text className="min-w-0 flex-1 text-sm font-semibold text-text">{props.label}</Text>
      <ExternalLinkIcon className="h-4 w-4 text-text-muted" strokeWidth={2} aria-hidden />
    </Pressable>
  )
}

export function ContactModal(props: ContactModalProps): React.JSX.Element {
  const mailUrl = contactMailUrl(contactDeviceLine(contactDeviceOf(Platform, useRunningAppVersion())))

  // 모달부터 닫는다. 앱으로 돌아왔을 때 모달이 남아 있으면 다시 고르라는 것처럼 보인다.
  function choose(open: () => void): void {
    props.onClose()
    open()
  }

  return (
    <Modal onClose={props.onClose} testId="contact-modal-overlay" align="center">
      <Modal.Card close={{ onPress: props.onClose, testID: 'contact-modal-close' }}>
        <View className="gap-4">
          {/* 제목이 닫기 X 밑으로 들어가지 않게 X 자리만큼 비운다. */}
          <View className="pr-6">
            <ModalHeader icon={HeadsetIcon} tone="primary" title="문의 · 버그 제보" />
          </View>
          <View className="gap-1.5">
            <ContactCell
              label="메일"
              icon={<IconBadge icon={MailIcon} size={32} />}
              onPress={() =>
                choose(() => {
                  Linking.openURL(mailUrl).catch(() =>
                    useToastStore.getState().showError('메일 앱을 열지 못했습니다'),
                  )
                })
              }
            />
            <ContactCell
              label="카카오톡 오픈채팅"
              icon={<KakaoTalkIcon size={32} />}
              onPress={() => choose(openContactOpenChat)}
            />
          </View>
        </View>
      </Modal.Card>
    </Modal>
  )
}
