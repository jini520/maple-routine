/**
 * 새로 깐 앱이 기록이 있는 이전 기기보다 먼저 로그인했을 때 로그인 화면 위에 세우는 안내 카드. 캐릭터 설정 대신 이전 기기에서 먼저
 * 올리라고 한다. 안내 스토어의 자리가 `guide` 일 때만 그린다.
 *
 * 다른 기기의 올리기를 기다리는 자리라 처음 동기화 잠금 화면(`FirstSyncLock`)과 같이 스크림 위 `ModalSurface` 다. RN `Modal` 이
 * 아니라서 기기 뒤로가기는 로그인 화면이 받아 앱을 백그라운드로 보낸다. 캐릭터 설정처럼 마쳐야 넘어가는 자리라 X 가 없다.
 *
 * @see docs/features/app-entry.md `이전 기기 기록 먼저 올리기`
 */
import { useCallback } from 'react'
import { Pressable, View } from 'react-native'

import { keepWords } from '@maple-routine/core/lib/keep-words'
import {
  recheckPhoneFirstSync,
  startWithoutPhone,
  usePhoneFirstSyncGuideStore,
} from '@maple-routine/core/features/server-sync/phone-first-sync-guide'

import { Button, RefreshCwIcon, Text } from '../../components/atoms'
import { InsetNote, InsetRow } from '../../components/molecules/InsetRow/InsetRow'
import { ModalHeader } from '../../components/molecules/ModalHeader/ModalHeader'
import { ModalSurface } from '../../components/organisms/Modal/Modal'
import { useReturnToForeground } from '../../hooks/useReturnToForeground'

const STEPS = ['이전 기기에서 메이플 루틴을 열어주세요.', '기록 동기화가 끝날 때까지 기다려 주세요.', '이 기기로 돌아와 주세요.']

/** 하는 차례의 번호. 웹 안내의 번호와 같은 모양이다. */
function StepNumber(props: { n: number }): React.JSX.Element {
  return (
    <View className="h-[18px] w-[18px] items-center justify-center rounded-full bg-primary-tint">
      <Text className="text-11 font-bold text-primary-ink">{props.n}</Text>
    </View>
  )
}

export function FirstSyncGuide(): React.JSX.Element | null {
  const { view, checking, notYet } = usePhoneFirstSyncGuideStore()
  // 이전 기기를 보러 다른 앱에 갔다 온 사람은 누르지 않아도 넘어가야 한다. 정해진 간격으로는 묻지 않는다.
  const recheckOnReturn = useCallback(() => void recheckPhoneFirstSync('return'), [])
  useReturnToForeground(recheckOnReturn)

  if (view !== 'guide') return null

  return (
    <View testID="first-sync-guide" className="absolute inset-0 items-center justify-center bg-scrim px-4">
      <ModalSurface>
        <View className="gap-4">
          {/* 아이콘은 이전 기기에서 볼 처음 동기화 잠금 화면과 같다. */}
          <ModalHeader icon={RefreshCwIcon} tone="primary" title="동기화할 수 있는 데이터가 있어요" />

          <View className="gap-1.5">
            {STEPS.map((label, index) => (
              <InsetRow
                key={label}
                testID={`first-sync-guide-step-${index + 1}`}
                leading={<StepNumber n={index + 1} />}
                label={label}
              />
            ))}
          </View>

          {notYet && (
            <InsetNote>
              {keepWords('아직 이전 기기의 기록이 올라오지 않았어요. 이전 기기에서 동기화가 끝났는지 확인해 주세요.')}
            </InsetNote>
          )}

          <View className="gap-1">
            <Button
              variant="primary"
              busy={checking}
              disabled={checking}
              onPress={() => void recheckPhoneFirstSync('button')}
              className="w-full flex-row items-center justify-center"
            >
              다시 확인
            </Button>
            <Pressable role="button" onPress={startWithoutPhone} className="self-center px-3 pb-0.5 pt-2.5">
              <Text className="text-xs text-text-muted">이전 기기 없이 시작하기</Text>
            </Pressable>
          </View>
        </View>
      </ModalSurface>
    </View>
  )
}
