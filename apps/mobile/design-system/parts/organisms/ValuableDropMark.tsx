/**
 * 고가 드롭 표시 organism 의 브라우저 판. 먹은 고가 아이템 그림을 틀 없이 늘어놓고 나머지 개수를 오로라 글자로 적는다. 그림 뒤 빛은 앱과 같은
 * 값의 방사 그라디언트를 DOM SVG 로 그린다
 */
import { useId } from 'react'

import { dropItemIconOf } from '@maple-routine/core/lib/assets/asset-lookup'

import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import type { ValuableDropMark as AppValuableDropMark } from '../../../src/components/organisms/ValuableDropMark/ValuableDropMark'
import { ICON_GLOW, MAX_ICONS } from '../../../src/components/organisms/ValuableDropMark/icon-glow'
import { imageUri } from '../../image'
import { View } from '../../native'
import { AuroraText } from '../molecules/AuroraText'

function IconGlow(): React.JSX.Element {
  const id = useId()
  const r = ICON_GLOW.size / 2
  return (
    <svg
      width={ICON_GLOW.size}
      height={ICON_GLOW.size}
      style={{ position: 'absolute', left: ICON_GLOW.offset, top: ICON_GLOW.offset, pointerEvents: 'none' }}
      aria-hidden
    >
      <defs>
        <radialGradient id={id} cx="50%" cy="50%" r="50%">
          {ICON_GLOW.stops.map((stop) => (
            <stop key={stop.offset} offset={stop.offset} stopColor={stop.color} stopOpacity={stop.opacity} />
          ))}
        </radialGradient>
      </defs>
      <circle cx={r} cy={r} r={r} fill={`url(#${id})`} />
    </svg>
  )
}

export function ValuableDropMark(props: Parameters<typeof AppValuableDropMark>[0]): React.JSX.Element {
  const shown = props.drops.slice(0, MAX_ICONS)
  const extra = props.drops.length - shown.length

  return (
    <View testID="valuable-drop-mark" role="img" aria-label={props.label} className="flex-row items-center gap-1">
      {shown.map((drop, index) => {
        const url = dropItemIconOf(drop.itemKey)
        return (
          <View key={`${drop.itemKey ?? drop.itemName}-${index}`} testID="valuable-drop-icon" className="h-5 w-5">
            <IconGlow />
            {url === null ? (
              <View className="h-5 w-5 rounded-md bg-surface-2" />
            ) : (
              <img src={imageUri(url)} alt="" className="relative h-5 w-5" style={{ objectFit: 'contain' }} />
            )}
          </View>
        )
      })}
      {extra > 0 && (
        <AuroraText className="ml-px text-11 font-bold" style={TABULAR_NUMS}>
          +{extra}
        </AuroraText>
      )}
    </View>
  )
}
