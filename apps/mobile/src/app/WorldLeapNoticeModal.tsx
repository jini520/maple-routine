/**
 * 월드를 옮긴 것으로 보이는 캐릭터를 관리 목록에서 바꿀지 묻는 모달. 여러 캐릭터는 이 모달 하나에 모은다.
 *
 * 판정이 동기화와 로스터 조회 양쪽에서 나서 어느 화면에서든 뜬다. 어느 캐릭터인지는 월드로 말한다. 두 캐릭터의 이름 · 직업이 같아
 * 이름만으로는 무엇이 무엇으로 바뀌는지 알 수 없다. 2캐릭터부터는 어느 캐릭터의 월드인지 얼굴과 이름을 함께 둔다.
 *
 * 저장은 `confirmWorldLeap` 이 한다. 서버가 받지 않으면 그쪽이 토스트로 알리고 이 모달은 남는다.
 */
import { useState } from 'react'
import { View } from 'react-native'

import { worldLeapCopyOf } from '@maple-routine/core/features/character-manage/copy'
import type { WorldLeapNotice } from '@maple-routine/core/features/character-manage/world-leap'
import { useWorldLeapStore } from '@maple-routine/core/features/character-manage/world-leap-store'
import { confirmWorldLeap } from '@maple-routine/core/features/schedule-sync/save-tracked'
import { keepWords } from '@maple-routine/core/lib/keep-words'
import { worldNameOf } from '@maple-routine/core/lib/world/worlds'

import { ArrowRightIcon, Text } from '../components/atoms'
import { CharacterAvatar } from '../components/molecules/CharacterAvatar/CharacterAvatar'
import { INSET_ROW_CLASS } from '../components/molecules/InsetRow/InsetRow'
import { NoticeModal } from '../components/organisms/NoticeModal/NoticeModal'

/** `옛 월드 → 새 월드` 한 줄. 이름 아래에 설 때는 한 단계 작다 */
function WorldsLine(props: { notice: WorldLeapNotice; small?: boolean }): React.JSX.Element {
  const { from, to } = props.notice
  const text = props.small ? 'text-xs' : 'text-sm'
  return (
    <View className={`flex-row items-center ${props.small ? 'gap-1.5' : 'gap-2'}`}>
      <Text className={`${text} text-text-muted`}>{worldNameOf(from.worldKey, from.world ?? '')}</Text>
      <ArrowRightIcon className={`${props.small ? 'h-3 w-3' : 'h-3.5 w-3.5'} text-text-muted`} aria-hidden />
      <Text className={`${text} font-semibold text-text`}>{worldNameOf(to.worldKey, to.world)}</Text>
    </View>
  )
}

/** 안내의 내용. 1캐릭터는 이름이 제목에 있어 월드 한 줄만 둔다 */
function LeapRows(props: { notices: readonly WorldLeapNotice[] }): React.JSX.Element {
  if (props.notices.length === 1) {
    return (
      <View className={INSET_ROW_CLASS}>
        <WorldsLine notice={props.notices[0]!} />
      </View>
    )
  }
  return (
    <View className="gap-1.5">
      {props.notices.map((notice) => (
        <View key={notice.from.ocid} className={`flex-row items-center gap-2.5 ${INSET_ROW_CLASS}`}>
          <CharacterAvatar overFrame mirrored imageUrl={notice.from.imageUrl} name={notice.from.name} size={36} />
          <View className="min-w-0 flex-1 gap-0.5">
            <Text className="text-sm font-semibold text-text">{notice.from.name}</Text>
            <WorldsLine notice={notice} small />
          </View>
        </View>
      ))}
    </View>
  )
}

/** @example <WorldLeapNoticeModal /> */
export function WorldLeapNoticeModal(): React.JSX.Element | null {
  const notices = useWorldLeapStore((state) => state.notices)
  const dismiss = useWorldLeapStore((state) => state.dismiss)
  /** 서버의 답을 기다리는 중. 그동안 주 버튼의 글자 자리에 스피너가 돌고 닫히지 않는다 */
  const [saving, setSaving] = useState(false)

  async function handleConfirm(): Promise<void> {
    setSaving(true)
    try {
      await confirmWorldLeap()
    } finally {
      setSaving(false)
    }
  }

  if (notices.length === 0) return null

  const copy = worldLeapCopyOf(notices)
  return (
    <NoticeModal
      icon={ArrowRightIcon}
      // 실패가 아니라 알아차린 것이라 `error` 를 쓰지 않는다.
      tone="third"
      title={copy.title}
      content={<LeapRows notices={notices} />}
      description={keepWords(copy.description)}
      action={{ label: copy.action, onPress: () => void handleConfirm(), busy: saving, disabled: saving }}
      onClose={dismiss}
      closeDisabled={saving}
      testId="world-leap-notice-overlay"
    />
  )
}
