/**
 * 얼굴 원과 그 둘레 링 organism 의 브라우저 판. 호 경로 · 치수는 앱의 `portrait-arc` · `portrait-metrics` 를 읽고, 곡선 글자는 앱의
 * `react-native-svg` 자리에 DOM SVG 의 `textPath` 로 그린다. 앱 설정의 글자 크기 배수는 곱하지 않는다
 */
import { Circle, Path } from 'react-native-svg'

import type {
  CharacterPortraitProps,
  CompactPortraitProps,
  RailPortraitProps,
} from '../../../src/components/organisms/CharacterPortrait/CharacterPortrait'
import type { PortraitCaptionProps } from '../../../src/components/organisms/CharacterPortrait/PortraitCaption'
import type {
  EmptyRing as AppEmptyRing,
  PortraitRingProgress,
  ProgressArc as AppProgressArc,
  SegmentedRing as AppSegmentedRing,
} from '../../../src/components/organisms/CharacterPortrait/PortraitRing'
import {
  isFullTurn,
  portraitRingArcPath,
  portraitRingSpan,
  portraitTextArcPath,
  portraitTextOffsetPercent,
  ringRatio,
} from '../../../src/components/organisms/CharacterPortrait/portrait-arc'
import {
  PORTRAIT_COMPACT,
  PORTRAIT_RAIL,
  RING_STROKE_PROPS,
  SELECTED_DIM_OPACITY,
} from '../../../src/components/organisms/CharacterPortrait/portrait-metrics'
import { Svg } from '../../../src/lib/nativewind-interop'
import { Pressable, View } from '../../native'
import { useThemeAppearance } from '../../theme'
import { ProgressRing } from '../atoms/ProgressRing'
import { Text } from '../atoms/Text'
import { CharacterAvatar } from '../molecules/CharacterAvatar'

export function CharacterPortrait(props: CharacterPortraitProps): React.JSX.Element {
  if (props.variant === 'compact') return <CompactPortrait {...props} />
  return <RailPortrait {...props} />
}

/** 그림이 없을 때의 머리글자. 글자 크기는 규격마다 호출부가 준다 */
function InitialFallback(props: { name: string; textClass: string; testID?: string }): React.JSX.Element {
  return (
    <View testID={props.testID} className="h-full w-full items-center justify-center bg-surface-2">
      <Text className={`font-bold text-text ${props.textClass}`}>{props.name.charAt(0)}</Text>
    </View>
  )
}

function CompactPortrait(props: CompactPortraitProps): React.JSX.Element {
  return (
    <View className="relative shrink-0 items-center justify-center" style={{ width: PORTRAIT_COMPACT.slot, height: PORTRAIT_COMPACT.slot }}>
      <SegmentedRing cleared={props.clears.cleared} total={props.clears.total} label={props.clears.label} />
      <CharacterAvatar
        testID="portrait-face"
        imageTestID="character-portrait-image"
        imageUrl={props.imageUrl}
        name={props.characterName}
        size={PORTRAIT_COMPACT.faceSize}
        unavailable={props.unavailable}
        mirrored={props.mirrored}
        fallback={<InitialFallback testID="portrait-face-fallback" name={props.characterName} textClass="text-xs" />}
      />
    </View>
  )
}

function RailPortrait(props: RailPortraitProps): React.JSX.Element {
  const { definition } = useThemeAppearance()
  const ringLabel = (ring: PortraitRingProgress): string => `${ring.label} ${ring.completed}/${ring.total}`
  const ringsLabel = props.rings.length === 0 ? '' : `, ${props.rings.map(ringLabel).join(' · ')}`

  return (
    <Pressable
      testID="character-portrait"
      role="button"
      aria-label={`${props.level !== null ? `Lv.${props.level} ` : ''}${props.characterName}${ringsLabel}`}
      onPress={props.onPress}
      style={{ opacity: props.isSelected ? 1 : SELECTED_DIM_OPACITY, width: PORTRAIT_RAIL.slotW, height: PORTRAIT_RAIL.slotH }}
    >
      <View
        className="absolute"
        style={{ top: PORTRAIT_RAIL.centerY - PORTRAIT_RAIL.faceSize / 2, left: (PORTRAIT_RAIL.slotW - PORTRAIT_RAIL.faceSize) / 2 }}
      >
        <CharacterAvatar
          testID="portrait-face"
          imageTestID="character-portrait-image"
          imageUrl={props.imageUrl}
          name={props.characterName}
          size={PORTRAIT_RAIL.faceSize}
          unavailable={props.unavailable}
          fallback={<InitialFallback testID="portrait-face-fallback" name={props.characterName} textClass="text-sm" />}
        />
      </View>

      <View pointerEvents="none" className="absolute inset-0">
        <Svg width={PORTRAIT_RAIL.slotW} height={PORTRAIT_RAIL.slotH} viewBox={`0 0 ${PORTRAIT_RAIL.slotW} ${PORTRAIT_RAIL.slotH}`}>
          {props.rings.length === 0 && (
            <EmptyRing color={props.isSelected ? definition.primary : definition.border} strokeWidth={PORTRAIT_RAIL.emptyRingStroke} />
          )}
          {props.rings.length === 1 && <ProgressArc half="full" progress={props.rings[0]} color={definition.primary} track={definition.border} />}
          {props.rings.length === 2 && (
            <>
              <ProgressArc half="left" progress={props.rings[0]} color={definition.primary} track={definition.border} />
              <ProgressArc half="right" progress={props.rings[1]} color={definition.third} track={definition.border} />
            </>
          )}
          <PortraitCaption pathId={`portrait-text-${props.ocid}`} level={props.level} characterName={props.characterName} color={definition.text} />
        </Svg>
      </View>
    </Pressable>
  )
}

/** 레일의 링 한 바퀴. 호로는 시작점과 끝점이 같아 못 그린다 */
function FullRing(props: { testID: string; color: string }): React.JSX.Element {
  return <Circle testID={props.testID} cx={PORTRAIT_RAIL.centerX} cy={PORTRAIT_RAIL.centerY} r={PORTRAIT_RAIL.ringR} stroke={props.color} {...RING_STROKE_PROPS} />
}

/** 링을 안 그리는 화면이 링 자리에 세우는 선 */
export function EmptyRing(props: Parameters<typeof AppEmptyRing>[0]): React.JSX.Element {
  return (
    <Circle
      testID="portrait-empty-ring"
      cx={PORTRAIT_RAIL.centerX}
      cy={PORTRAIT_RAIL.centerY}
      r={PORTRAIT_RAIL.ringR}
      fill="none"
      stroke={props.color}
      strokeWidth={props.strokeWidth}
    />
  )
}

/** 트랙 위에 찬 만큼을 덧그리는 호 */
export function ProgressArc(props: Parameters<typeof AppProgressArc>[0]): React.JSX.Element {
  const span = portraitRingSpan(props.half)
  const wholeTurn = isFullTurn(span)
  const ratio = ringRatio(props.progress.completed, props.progress.total)
  const filled = portraitRingArcPath(span.from, span.from + (span.to - span.from) * ratio)

  return (
    <>
      {wholeTurn ? (
        <FullRing testID="portrait-ring-track" color={props.track} />
      ) : (
        <Path testID="portrait-ring-track" d={portraitRingArcPath(span.from, span.to)} stroke={props.track} {...RING_STROKE_PROPS} />
      )}
      {wholeTurn && ratio >= 1 ? (
        <FullRing testID="portrait-ring-fill" color={props.color} />
      ) : (
        filled !== '' && <Path testID="portrait-ring-fill" d={filled} stroke={props.color} {...RING_STROKE_PROPS} />
      )}
    </>
  )
}

/** 처치 한도만큼 쪼갠 칸 링. 채우는 셈은 앱과 같은 `ProgressRing` atom 이 든다 */
export function SegmentedRing(props: Parameters<typeof AppSegmentedRing>[0]): React.JSX.Element {
  const { definition } = useThemeAppearance()
  return (
    <View pointerEvents="none" role="img" aria-label={`${props.label} 보스 처치 ${props.cleared} / ${props.total}`} className="absolute inset-0">
      <ProgressRing
        size={PORTRAIT_COMPACT.slot}
        stroke={PORTRAIT_COMPACT.ringStroke}
        direction="ccw"
        track={definition.border}
        fill={definition.primary}
        progress={{ kind: 'segments', cleared: props.cleared, total: props.total, gap: PORTRAIT_COMPACT.ringGap }}
      />
    </View>
  )
}

/** 얼굴 아래를 도는 곡선 글자. 레벨과 이름이 호 하나를 같은 글자로 나눠 쓴다 */
export function PortraitCaption(props: PortraitCaptionProps): React.JSX.Element {
  const font = { fontSize: PORTRAIT_RAIL.textFontSize, fontWeight: 600 }
  return (
    <>
      <defs>
        <path id={props.pathId} d={portraitTextArcPath()} />
      </defs>
      {props.level !== null && (
        <text data-testid="portrait-level-text" {...font} fill={props.color} textAnchor="end">
          <textPath href={`#${props.pathId}`} startOffset={portraitTextOffsetPercent('left')}>
            {`Lv.${props.level}`}
          </textPath>
        </text>
      )}
      <text data-testid="portrait-name-text" {...font} fill={props.color} textAnchor={props.level === null ? 'middle' : 'start'}>
        <textPath href={`#${props.pathId}`} startOffset={props.level === null ? '50%' : portraitTextOffsetPercent('right')}>
          {props.characterName}
        </textPath>
      </text>
    </>
  )
}
