/**
 * 대표 캐릭터의 전신 그림. 위젯과 동작 고르기 시트의 미리보기가 같은 크기로 쓴다.
 *
 * 고른 행동 · 표정의 그림을 다 받으면 움직이고, 못 받았거나 움직일 수 없으면 기본 그림 한 장으로 선다.
 */
import { Image as CachedImage } from 'expo-image'
import { Image, View, type ImageStyle, type ViewStyle } from 'react-native'

import { unknownCharacterAsset } from '@maple-routine/core/lib/assets/asset-lookup'
import { lookFrameKey, lookFrameUrl } from '@maple-routine/core/lib/character-look'
import { FIGURE_BOX, figureCropStyle } from '@maple-routine/core/lib/figure-crop'
import type { FigureMotion, LookFrame } from '@maple-routine/core/types/figure-motion'
import { DiskCachedImage } from '../../../components/atoms'
import { FIGURE_CACHE_POLICY, useFigureSteps } from './useFigureStep'

/** 전신 그림 높이. 오른쪽 열이 세 줄(닉네임 · 레벨 · EXP 칸)이라 그 높이에 맞춘다 */
export const FIGURE_HEIGHT = 76
const FIGURE_SCALE = FIGURE_HEIGHT / FIGURE_BOX.height
/** 그림 자리 폭에서 칸 좌우를 빼는 몫. 단상 칸은 무기가 들어갈 만큼 넓어 이 좁은 자리에서는 캐릭터 양옆이 빈다 */
const FIGURE_SIDE_TRIM = 0.2
export const FIGURE_WIDTH = FIGURE_BOX.width * (1 - FIGURE_SIDE_TRIM * 2) * FIGURE_SCALE
/** 칸을 아래로 내리는 거리(그림 px). 넥슨 그림의 캐릭터는 칸 바닥(발끝)에 붙어 서서, 칸 그대로면 머리 위만 빈다 */
const FIGURE_DROP = 10

/**
 * 그림 칸의 크기와 그 안에 그림을 놓는 자리.
 *
 * 실루엣(`known` 이 거짓)도 전신 그림과 같은 몫을 빼고 같은 거리만큼 내려야 발이 같은 줄에 닿는다.
 */
function figurePlacement(scale: number, known: boolean): { box: ViewStyle; image: ImageStyle } {
  const pxPerSource = FIGURE_SCALE * scale
  const crop = figureCropStyle(pxPerSource, known)
  return {
    box: { width: FIGURE_WIDTH * scale, height: FIGURE_HEIGHT * scale },
    image: {
      position: 'absolute',
      ...crop,
      left: crop.left - FIGURE_BOX.width * FIGURE_SIDE_TRIM * pxPerSource,
      top: crop.top - FIGURE_DROP * pxPerSource,
    },
  }
}

export interface RepresentativeFigureProps {
  name: string
  /** `null` 이면 흰 실루엣이 선다. 조회 불가거나 얼굴을 모를 때다 */
  imageUrl: string | null
  motion: FigureMotion
  /** 화면이나 앱이 안 보이면 거짓. 멈춘다 */
  active: boolean
  /** 고른 값의 그림을 다 받았으면 참. 거짓이면 기본 그림 한 장으로 선다 */
  ready: boolean
  /** 그림마다 붙는 testID 의 앞부분 */
  testIdPrefix: string
  /** 폰 크기에 대한 배수. 안 주면 1. `transform` 으로 키우면 그림이 화면 크기에 맞춰 줄어든 뒤라 흐려진다 */
  scale?: number
}

/** 멈춰 있을 때 서는 그림. 고른 첫 행동의 첫 장이다 */
function stillFrameOf(motion: FigureMotion): LookFrame {
  return { action: motion.actions[0], frame: 0, emotion: motion.emotions[0], emotionFrame: 0 }
}

/** 그림 전부를 겹쳐 깔고 지금 칸만 보이는 층. 주소를 그때 바꾸면 그림을 다시 그리는 동안 깜빡인다 */
function FigureFrames(props: RepresentativeFigureProps & { imageUrl: string }): React.JSX.Element {
  const { step, layers } = useFigureSteps(props.active, props.motion)
  const still = stillFrameOf(props.motion)
  const shownKey = lookFrameKey(step?.frame ?? still)
  const stack = layers.length > 0 ? layers : [still]
  const scale = props.scale ?? 1
  const { box, image } = figurePlacement(scale, true)

  return (
    <View
      testID={`${props.testIdPrefix}-frame`}
      // 뒤집은 뒤에 올린다. 뒤집기 전에 올려도 위아래는 같지만, 순서를 고정해야 값을 읽기 쉽다.
      style={{
        ...box,
        overflow: 'visible',
        transform: [{ translateY: -(step?.liftPx ?? 0) * scale }, { scaleX: -1 }],
      }}
    >
      {stack.map((frame, index) => {
        const key = lookFrameKey(frame)
        return (
          <CachedImage
            key={key}
            testID={`${props.testIdPrefix}-${key}`}
            accessibilityLabel={index === 0 ? props.name : undefined}
            source={{ uri: lookFrameUrl(props.imageUrl, frame) }}
            cachePolicy={FIGURE_CACHE_POLICY}
            contentFit="fill"
            style={{ ...image, opacity: key === shownKey ? 1 : 0 }}
          />
        )
      })}
    </View>
  )
}

/** 멈춘 전신 그림. 통계 단상과 같은 칸에 서고 칸 밖도 자르지 않는다. 그릴 얼굴이 없으면 흰 실루엣이 같은 칸에 선다 */
function StillFigure(props: RepresentativeFigureProps): React.JSX.Element {
  const { box, image } = figurePlacement(props.scale ?? 1, props.imageUrl !== null)
  return (
    <View testID={`${props.testIdPrefix}-frame`} style={{ ...box, transform: [{ scaleX: -1 }] }}>
      {props.imageUrl === null ? (
        <Image
          testID={`${props.testIdPrefix}-unknown`}
          accessibilityLabel={props.name}
          source={unknownCharacterAsset() ?? undefined}
          style={image}
        />
      ) : (
        <DiskCachedImage
          testID={props.testIdPrefix}
          accessibilityLabel={props.name}
          uri={props.imageUrl}
          style={image}
        />
      )}
    </View>
  )
}

/** 좌우를 뒤집어 캐릭터가 오른쪽(닉네임 · 레벨)을 바라보게 한다. 빼는 몫이 좌우 같아 칸은 그대로다 */
export function RepresentativeFigure(props: RepresentativeFigureProps): React.JSX.Element {
  const { imageUrl } = props
  return props.ready && imageUrl !== null ? <FigureFrames {...props} imageUrl={imageUrl} /> : <StillFigure {...props} />
}

