/**
 * 고가 아이템 드롭 연출 organism 의 브라우저 판. 앱의 전체화면 `Modal` 자리에, 가장 가까운 자리 잡은 상자(카드의 장면 상자)를 덮는 층을 깐다
 *
 * 프레임을 넘기지 않고 한 장면을 그린다. 화면 버스트가 끝나 중앙 아이템이 떠 있고, 빛기둥이 반복 단계의 첫 장에 선 때다. 그래서 그 한 장만
 * 깔고, 아이템의 팝인 · 부유는 멈춘 자리다. 배경은 앱 SVG 와 같은 타원 두 겹을 CSS 방사 그라디언트로 그린다. 앞에 적은 겹이 위라서 앱이
 * 그리는 차례(아래 청록 → 위 보라)를 뒤집어 적고 바탕색을 맨 뒤에 깐다
 */
import { buildPillarFrames, type FrameBitmapSize } from '@maple-routine/core/features/drop-effect/frame-layout'
import { dropItemIconOf } from '@maple-routine/core/lib/assets/asset-lookup'
import { findDropItem } from '@maple-routine/core/lib/drop/drop-items'
import type { ImageAssetRef } from '@maple-routine/core/types/image-asset'
import { DROP_EFFECT_BACKDROP, DROP_EFFECT_ITEM } from '@maple-routine/tokens/drop-effect'

import type { DropEffectOverlay as AppDropEffectOverlay } from '../../../src/components/organisms/DropEffectOverlay/DropEffectOverlay'
import { DROP_EFFECT_HINT, DROP_EFFECT_HINT_STYLE } from '../../../src/components/organisms/DropEffectOverlay/drop-effect-hint'
import { imageUri } from '../../image'
import { Pressable, View } from '../../native'
import { Text } from '../atoms/Text'

const BACKDROP = [
  ...[...DROP_EFFECT_BACKDROP.glows]
    .reverse()
    .map(
      (glow) =>
        `radial-gradient(${DROP_EFFECT_BACKDROP.rx} ${DROP_EFFECT_BACKDROP.ry} at 50% ${glow.cy}, ${glow.color} 0%, ${glow.color}00 ${DROP_EFFECT_BACKDROP.fade})`,
    ),
  DROP_EFFECT_BACKDROP.base,
].join(', ')

/** 멈춘 장면의 빛기둥 장. 반복 단계(`loop`)의 첫 장이다 */
const SETTLED_PILLAR_KEY = 'loop-0'

/** 그림 표의 크기. 모르면 그 장을 깔지 않는다. 크기 없이 놓으면 장마다 기둥이 최대 26px 튄다 */
function bitmapSizeOf(ref: ImageAssetRef): FrameBitmapSize | null {
  if (typeof ref !== 'object' || ref.width <= 0 || ref.height <= 0) return null
  return { width: ref.width, height: ref.height }
}

export function DropEffectOverlay(props: Parameters<typeof AppDropEffectOverlay>[0]): React.JSX.Element {
  const itemUrl = dropItemIconOf(props.itemKey)
  const pillar = buildPillarFrames(bitmapSizeOf).find((frame) => frame.key === SETTLED_PILLAR_KEY)

  return (
    <View testID="drop-effect-overlay-modal" className="absolute inset-0">
      <Pressable
        testID="drop-effect-overlay"
        onPress={props.onClose}
        className="flex-1 overflow-hidden"
        style={{ backgroundColor: DROP_EFFECT_BACKDROP.base, backgroundImage: BACKDROP }}
      >
        {/* 빛기둥. 이 상자의 왼쪽 위가 기둥의 지면 기준점이고, 장은 자기 기준점이 그 점에 오도록 음수 좌표로 놓인다. 검은 바탕 위에 더하는
            합성이라 `screen` 이다 */}
        <View
          testID="drop-effect-pillar"
          pointerEvents="none"
          className="absolute left-1/2"
          style={{
            top: DROP_EFFECT_ITEM.centerTop,
            marginTop: DROP_EFFECT_ITEM.size / 2 + DROP_EFFECT_ITEM.pillarOffsetY,
            zIndex: 2,
            mixBlendMode: 'screen',
          }}
        >
          {pillar !== undefined && (
            <View style={{ position: 'absolute', ...pillar.placement }}>
              <img data-testid="drop-effect-pillar-frame" src={imageUri(pillar.source)} alt="" style={{ width: '100%', height: '100%' }} />
            </View>
          )}
        </View>

        {itemUrl !== null && (
          <View
            testID="drop-effect-item"
            pointerEvents="none"
            className="absolute left-1/2"
            style={{
              top: DROP_EFFECT_ITEM.centerTop,
              zIndex: 3,
              marginLeft: -DROP_EFFECT_ITEM.size / 2,
              marginTop: -DROP_EFFECT_ITEM.size / 2,
            }}
          >
            <img
              data-testid="drop-effect-item-image"
              src={imageUri(itemUrl)}
              alt={findDropItem(props.itemKey)?.name ?? ''}
              style={{ width: DROP_EFFECT_ITEM.size, height: DROP_EFFECT_ITEM.size, objectFit: 'contain' }}
            />
          </View>
        )}

        <View className="absolute inset-x-0 bottom-6" pointerEvents="none" style={{ zIndex: 5 }}>
          <Text className="text-center text-xs" style={DROP_EFFECT_HINT_STYLE}>
            {DROP_EFFECT_HINT}
          </Text>
        </View>
      </Pressable>
    </View>
  )
}
