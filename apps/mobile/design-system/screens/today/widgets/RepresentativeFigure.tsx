/**
 * 대표 캐릭터 전신 그림의 브라우저 판. 위젯과 동작 고르기 시트의 미리보기가 같은 크기로 쓰는 부품.
 *
 * 넥슨의 동작 그림은 밖의 주소라 캔버스가 받지 않아서, 고른 동작과 관계없이 `imageUrl` 한 장으로 멈춰 선다. 조회 불가면 흰
 * 실루엣이 같은 칸에 선다
 */
import { unknownCharacterAsset } from '@maple-routine/core/lib/assets/asset-lookup'
import { FIGURE_BOX, figureCropStyle } from '@maple-routine/core/lib/figure-crop'
import type { CSSProperties } from 'react'

import type { RepresentativeFigureProps } from '../../../../src/app/today/widgets/RepresentativeFigure'
import { imageUri } from '../../../image'
import { View } from '../../../native'

export type { RepresentativeFigureProps } from '../../../../src/app/today/widgets/RepresentativeFigure'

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
function figurePlacement(scale: number, known: boolean): { box: { width: number; height: number }; image: CSSProperties } {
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

/**
 * 좌우를 뒤집어 캐릭터가 오른쪽(닉네임 · 레벨)을 바라보게 한 멈춘 전신 그림. 빼는 몫이 좌우 같아 칸은 그대로다. 통계 단상과 같은 칸에
 * 서고 칸 밖도 자르지 않는다
 */
export function RepresentativeFigure(props: RepresentativeFigureProps): React.JSX.Element {
  const silhouette = props.unavailable ? unknownCharacterAsset() : null
  const { box, image } = figurePlacement(props.scale ?? 1, !props.unavailable)
  const source = props.unavailable ? (silhouette === null ? null : imageUri(silhouette)) : props.imageUrl
  return (
    <View testID={`${props.testIdPrefix}-frame`} style={{ ...box, transform: [{ scaleX: -1 }] }}>
      {source !== null && (
        <img
          data-testid={props.unavailable ? `${props.testIdPrefix}-unknown` : props.testIdPrefix}
          alt={props.name}
          src={source}
          style={{ ...image, maxWidth: 'none' }}
        />
      )}
    </View>
  )
}
