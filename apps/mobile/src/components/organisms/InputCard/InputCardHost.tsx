/**
 * 입력 카드가 서는 자리. 앱 셸이 `BottomSheetModalProvider` **뒤에** 하나만 세운다.
 *
 * 뒤에 세우는 것이 핵심이다. 시트는 그 프로바이더가 자기 자식들 뒤에 그리므로, 시트 안에서 그린
 * 것은 무엇으로 감싸도 시트 위로 못 올라간다. 여기는 프로바이더의 형제라 그 전부를 덮는다.
 *
 * 카드는 칸 하나를 받고 닫히므로 이 자리에 사는 것도 하나다.
 */
import { useEffect } from 'react'
import { BackHandler } from 'react-native'

import { useInputCardStore } from '@maple-routine/core/features/input-card/store'
import { useInputCardPress } from '@maple-routine/core/features/input-card/use-card-press'
import { InputCardLayer } from './InputCardLayer'

export function InputCardHost(): React.JSX.Element | null {
  const request = useInputCardStore((state) => state.request)
  const seq = useInputCardStore((state) => state.seq)
  const close = useInputCardStore((state) => state.close)
  const { waiting, press } = useInputCardPress()

  /**
   * 안드로이드 뒤로가기. 닫기 버튼 · 스크림 탭과 같은 뜻이라 친 값을 버린다. 저장의 답을 기다리는 동안은 닫지 않는다.
   *
   * `true` 를 돌려 뒤로가기를 여기서 끊는다. 안 끊으면 카드와 시트가 함께 닫힌다.
   */
  useEffect(() => {
    if (request === null) return
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (waiting === null) close()
      return true
    })
    return () => subscription.remove()
  }, [request, close, waiting])

  if (request === null) return null

  /** 누른 때의 카드가 아직 서 있으면 닫는다. 처리기가 그사이 다음 카드를 열었으면 방금 연 카드를 닫지 않는다 */
  function closeIfStill(): void {
    if (useInputCardStore.getState().seq === seq) close()
  }

  const { onConfirm, exclude, prev, ...card } = request
  return (
    /*
      `seed` 가 바뀌면 카드가 씨앗을 **다시 심는다**. 카드는 친 값과 스테퍼 수를 자기가 드는데,
      잇따라 열면 앞 아이템의 값이 그대로 남기 때문이다.

      **`key` 로 다시 세우지 않는다.** 다시 세우면 칸이 `autoFocus` 를 다시 걸어 키보드가 닫혔다
      열린다(사용자 지적). 그 깜빡임이 `다음` 을 누를 때마다 났다.

      확인은 끝난 뒤에 닫되 **다음 카드가 열렸으면 닫지 않는다**. 확인 안에서 다음 카드를 여는 흐름(드롭 판매가)이 있어, 그냥 닫으면
      방금 연 카드를 곧바로 닫는다. 확인이 약속을 돌려주면 서버 답을 기다리는 저장이다. 받지 않으면 카드가 친 값을 든 채 남는다.

      곁들이 버튼(기록 안함 · 이전)은 끝나도 닫지 않는다. 다른 기기 때문에 거절된 저장만 닫는다. 다시 눌러도 같은 답이기 때문이다.
    */
    <InputCardLayer
      seed={seq}
      {...card}
      waiting={waiting}
      exclude={
        exclude && {
          label: exclude.label,
          onPress: () => press('exclude', exclude.onPress, (outcome) => outcome === 'rejected' && closeIfStill()),
        }
      }
      prev={
        prev && {
          label: prev.label,
          onPress: (...given) => press('prev', () => prev.onPress(...given), (outcome) => outcome === 'rejected' && closeIfStill()),
        }
      }
      // 받은 그대로 넘긴다. 스테퍼를 안 넘긴 카드는 인자 하나로 부르는데, 여기서 둘로 펴면 그 카드의 받는 쪽이 없는 수를 보게 된다.
      onConfirm={(...given) => press('confirm', () => onConfirm(...given), (outcome) => outcome !== 'failed' && closeIfStill())}
      onCancel={close}
    />
  )
}
