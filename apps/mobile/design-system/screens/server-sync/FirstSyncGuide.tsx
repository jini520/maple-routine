/**
 * 새로 깐 앱이 기록이 있는 이전 기기보다 먼저 로그인했을 때 로그인 화면 위에 세우는 안내 카드의 브라우저 판. 차례 세 칸 아래 `다시 확인` 과
 * `이전 기기 없이 시작하기` 가 서고, 두 버튼은 일을 하지 않는다.
 *
 * 앱은 처음 동기화 안내 스토어의 자리 · 다시 묻는 중 · 아직 없음을 읽는다. 브라우저 판은 그 값을 장면 값으로 받는다
 */
import { keepWords } from '@maple-routine/core/lib/keep-words'
import type { PhoneFirstSyncGuideState } from '@maple-routine/core/features/server-sync/phone-first-sync-guide'

import { Pressable, View } from '../../native'
import { Button } from '../../parts/atoms/Button'
import { RefreshCwIcon } from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'
import { InsetNote, InsetRow } from '../../parts/molecules/InsetRow'
import { ModalHeader } from '../../parts/molecules/ModalHeader'
import { ModalSurface } from '../../parts/organisms/Modal'

/** 이전 기기 안내 장면 하나의 값. 앱의 처음 동기화 안내 스토어가 드는 것이다 */
export interface FirstSyncGuideScene {
  /** 캐릭터 설정 앞의 자리. `guide` 일 때만 안내 카드를 그린다 */
  readonly view: PhoneFirstSyncGuideState['view']
  /** 다시 묻는 중. `다시 확인` 이 도는 모양이다 */
  readonly checking: boolean
  /** `다시 확인` 을 눌렀는데 아직 기록이 올라오지 않은 상태. 버튼 위에 안쪽 안내가 선다 */
  readonly notYet: boolean
}

const STEPS = ['이전 기기에서 메이플 루틴을 열어주세요.', '기록 동기화가 끝날 때까지 기다려 주세요.', '이 기기로 돌아와 주세요.']

function noop(): void {}

/** 하는 차례의 번호. 웹 안내의 번호와 같은 모양 */
function StepNumber(props: { n: number }): React.JSX.Element {
  return (
    <View className="h-[18px] w-[18px] items-center justify-center rounded-full bg-primary-tint">
      <Text className="text-11 font-bold text-primary-ink">{props.n}</Text>
    </View>
  )
}

/**
 * 이전 기기 안내 카드. 자리가 `guide` 가 아니면 아무것도 그리지 않는다
 * @example <FirstSyncGuide scene={{ view: 'guide', checking: false, notYet: true }} />
 */
export function FirstSyncGuide(props: { readonly scene: FirstSyncGuideScene }): React.JSX.Element | null {
  const { view, checking, notYet } = props.scene

  if (view !== 'guide') return null

  return (
    <View testID="first-sync-guide" className="absolute inset-0 items-center justify-center bg-scrim px-4">
      <ModalSurface>
        <View className="gap-4">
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
              onPress={noop}
              className="w-full flex-row items-center justify-center"
            >
              다시 확인
            </Button>
            <Pressable role="button" onPress={noop} className="self-center px-3 pb-0.5 pt-2.5">
              <Text className="text-xs text-text-muted">이전 기기 없이 시작하기</Text>
            </Pressable>
          </View>
        </View>
      </ModalSurface>
    </View>
  )
}
