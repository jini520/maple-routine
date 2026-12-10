/**
 * 부팅 스플래시 두 번째 겹의 브라우저 판. 등장이 끝나 잎 · 이름 · 눈 조각이 모두 보이는 한 장면.
 *
 * 자리는 앱의 `splash/layout.ts` 에 기기 창(390 × 844)과 상단 인셋을 넣어 낸 값이고, 색은 고른 테마의 밝기에 맞춘 `splash/colors.ts` 의 값.
 * 눈 조각의 자리는 처음 그릴 때 이미 내려와 있는 자리(`startRatio`)이고 흔들림 · 회전은 없음. 본체 그림은 묶음에 넣으면 캔버스 한도를
 * 넘어서 캔버스에 함께 올린 파일의 주소
 */
import type { CSSProperties } from 'react'

import { SPLASH_LEAF_PATH, SPLASH_LEAF_VIEW_BOX } from '@maple-routine/tokens/splash-leaf'
import { WORDMARK_EM_HEIGHT, WORDMARK_GLYPHS } from '@maple-routine/tokens/splash-wordmark'

import snow0 from '../../assets/splash/snow-0.png'
import snow1 from '../../assets/splash/snow-1.png'
import snow2 from '../../assets/splash/snow-2.png'
import snow3 from '../../assets/splash/snow-3.png'
import snow4 from '../../assets/splash/snow-4.png'
import snow5 from '../../assets/splash/snow-5.png'
import snow6 from '../../assets/splash/snow-6.png'
import { SPLASH_COLORS } from '../../src/app/splash/colors'
import { splashLayout, type SplashSnowFlake } from '../../src/app/splash/layout'
import { DESIGN_INSETS, DESIGN_SCREEN_LAYOUT } from '../device'
import { appImageUri } from '../image'
import { View } from '../native'
import { useThemeAppearance } from '../theme'

/** 눈 조각 그림. 묶을 때 data URI 글자가 되고, 앱의 타입은 RN 에셋 번호라 글자로 바꿔 읽는 값 */
const SNOW_SPRITES = [snow0, snow1, snow2, snow3, snow4, snow5, snow6].map((sprite) => sprite as unknown as string)

/** 글자 패스에 두르는 같은 색 윤곽선의 두께. 앱의 `BootSplash` 와 같은 em 의 1000 분의 1 단위 */
const WORDMARK_STROKE_UNITS = 18

const LAYOUT = splashLayout({
  width: DESIGN_SCREEN_LAYOUT.windowWidthPx,
  height: DESIGN_SCREEN_LAYOUT.windowHeightPx,
  topInset: DESIGN_INSETS.top,
})

const COVER: CSSProperties = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden' }

/**
 * 처음 그릴 때 눈 조각의 위 끝. 앱의 내림 움직임이 `startRatio` 만큼 진행된 자리
 * @param flake 앱의 자리 계산이 낸 눈 조각
 */
function fallenTop(flake: SplashSnowFlake): number {
  return flake.fromY + (flake.toY - flake.fromY) * flake.startRatio
}

/**
 * 부팅 스플래시
 * @example <BootSplash />
 */
export function BootSplash(): React.JSX.Element {
  const { definition } = useThemeAppearance()
  const colors = SPLASH_COLORS[definition.mode]
  const glyphScale = LAYOUT.lockup.namePx / WORDMARK_EM_HEIGHT

  return (
    <View testID="boot-splash" style={{ ...COVER, backgroundColor: colors.sky }}>
      <View
        style={{
          ...COVER,
          backgroundImage: `linear-gradient(to bottom, ${colors.sky} 0%, ${colors.ground} ${colors.groundAt * 100}%, ${colors.ground} 100%)`,
        }}
      />
      <img
        data-testid="boot-splash-illustration"
        src={appImageUri('splash/body-wide.png')}
        alt=""
        style={{
          position: 'absolute',
          left: LAYOUT.image.left,
          bottom: 0,
          width: LAYOUT.image.width,
          height: LAYOUT.image.height,
          maxWidth: 'none',
        }}
      />
      {LAYOUT.snow.map((flake) => (
        <View
          key={flake.sprite}
          style={{ position: 'absolute', left: flake.left, top: fallenTop(flake), width: flake.width, height: flake.height }}
        >
          <img src={SNOW_SPRITES[flake.sprite]} alt="" style={{ width: flake.width, height: flake.height, maxWidth: 'none' }} />
        </View>
      ))}
      <View
        testID="boot-splash-lockup"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          flexDirection: 'row',
          justifyContent: 'center',
          alignItems: 'center',
          top: LAYOUT.lockup.top,
          gap: LAYOUT.lockup.gap,
        }}
      >
        <svg width={LAYOUT.lockup.leafWidth} height={LAYOUT.lockup.leafHeight} viewBox={SPLASH_LEAF_VIEW_BOX}>
          <path d={SPLASH_LEAF_PATH} fill={definition.primary} />
        </svg>
        <View style={{ flexDirection: 'row' }}>
          {WORDMARK_GLYPHS.map((glyph, index) => {
            const glyphWidth = glyph.advance * glyphScale
            if (glyph.path === '') return <View key={index} style={{ width: glyphWidth }} />
            return (
              <View key={index}>
                <svg width={glyphWidth} height={LAYOUT.lockup.namePx} viewBox={`0 0 ${glyph.advance} ${WORDMARK_EM_HEIGHT}`}>
                  <path
                    d={glyph.path}
                    fill={colors.ink}
                    stroke={colors.ink}
                    strokeWidth={WORDMARK_STROKE_UNITS}
                    strokeLinejoin="round"
                  />
                </svg>
              </View>
            )
          })}
        </View>
      </View>
    </View>
  )
}
