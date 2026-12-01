'use client'

import { SectionTitle } from '../atoms/SectionTitle'
import { SettingsRow } from '../molecules/SettingsRow'
import { WebModal } from './WebModal'

/**
 * 설정의 `앱 정보 및 계정` 창(480). `앱 정보` 에 현재 버전 · 개인정보 처리방침, `계정` 에 로그아웃과 그 아래 따로 묶은 데이터 삭제 ·
 * 계정 삭제다.
 *
 * 로그아웃을 지우는 두 행과 떼어 둔 것은 앱과 같다. 로그아웃은 다시 로그인하면 되돌릴 수 있어 지우는 행의 무리에 들지 않는다. 웹은 늘
 * 서버의 최신 파일을 받아 앱의 업데이트 확인 줄이 없다.
 *
 * @example <AboutModal version="0.1.0" onOpenPrivacy={openPrivacy} onSignOut={…} onClearData={…} onDeleteAccount={…} onClose={close} />
 */
export function AboutModal({
  version,
  onOpenPrivacy,
  onSignOut,
  onClearData,
  onDeleteAccount,
  onClose,
}: {
  readonly version: string
  readonly onOpenPrivacy: () => void
  readonly onSignOut: () => void
  readonly onClearData: () => void
  readonly onDeleteAccount: () => void
  readonly onClose: () => void
}) {
  return (
    <WebModal title="앱 정보 및 계정" width={480} onClose={onClose}>
      <div className="flex flex-col gap-3">
        <section className="flex flex-col gap-2">
          <SectionTitle>앱 정보</SectionTitle>
          <div className="flex flex-col gap-1">
            <SettingsRow label="현재 버전" kind="none" summary={version} />
            <SettingsRow label="개인정보 처리방침" kind="link" onClick={onOpenPrivacy} />
          </div>
        </section>
        <section className="flex flex-col gap-2">
          <SectionTitle>계정</SectionTitle>
          <SettingsRow label="로그아웃" kind="chevron" onClick={onSignOut} />
        </section>
        <div className="flex flex-col gap-1">
          <SettingsRow label="데이터 삭제" kind="chevron" onClick={onClearData} />
          <SettingsRow label="계정 삭제" kind="chevron" onClick={onDeleteAccount} />
        </div>
      </div>
    </WebModal>
  )
}
