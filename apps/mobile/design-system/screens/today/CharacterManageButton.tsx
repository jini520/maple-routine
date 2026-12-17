/**
 * today 머리의 캐릭터 관리 버튼 브라우저 판. 테마 컬러 테를 두른 원 안에 대표 캐릭터 얼굴 한 장이 서고, 누르면 아무 일도 없는 멈춘 장면
 */
import type { RepresentativeView } from '@maple-routine/core/features/today/view-model'

import { PORTRAIT_HEADER } from '../../../src/components/organisms/CharacterPortrait/portrait-metrics'
import { Pressable, View } from '../../native'
import { CircleUserRoundIcon } from '../../parts/atoms/Icon'
import { CharacterAvatar } from '../../parts/molecules/CharacterAvatar'
import { useThemeAppearance } from '../../theme'

/** 원 안의 여백이 드러내는 바탕. 테마 토큰으로는 낼 수 없는 순백과 순검정 */
const CIRCLE_BACKGROUND = { light: '#ffffff', dark: '#000000' } as const

/** 테두리 두께. 원 안의 여백(원 48 − 얼굴 40 의 절반 = 4)을 넘으면 여백이 선에 먹힌다 */
const CIRCLE_BORDER_PX = 2

/** 얼굴을 원 안에서 작게 보이게 하는 배수 */
const HEADER_FACE_ZOOM = 1.35

export function CharacterManageButton(props: {
  /** 대표 캐릭터. 없으면 사람 아이콘이 선다 */
  portrait: Pick<RepresentativeView, 'name' | 'imageUrl'> | null
}): React.JSX.Element {
  const mode = useThemeAppearance().definition.mode

  return (
    <Pressable
      role="button"
      aria-label="캐릭터 관리"
      style={{
        width: PORTRAIT_HEADER.slot,
        height: PORTRAIT_HEADER.slot,
        marginRight: 8,
        backgroundColor: CIRCLE_BACKGROUND[mode],
        borderWidth: CIRCLE_BORDER_PX,
      }}
      className="shrink-0 items-center justify-center rounded-full border-primary"
    >
      {props.portrait !== null && (
        <CharacterAvatar
          overFrame
          testID="character-manage-face-box"
          imageTestID="character-manage-face"
          imageUrl={props.portrait.imageUrl}
          name={props.portrait.name}
          size={PORTRAIT_HEADER.faceSize}
          faceZoom={HEADER_FACE_ZOOM}
        />
      )}

      {props.portrait === null && (
        <View testID="character-manage-fallback">
          <CircleUserRoundIcon className="h-6 w-6 text-text-muted" strokeWidth={2} aria-hidden />
        </View>
      )}
    </Pressable>
  )
}
