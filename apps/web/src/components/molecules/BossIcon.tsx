import { bossPortraitAssetIdOf } from '@maple-routine/core/lib/boss/bosses'
import { getBossPortraitIconCrop, getBossPortraitUrl } from '@maple-routine/core/lib/assets/asset-lookup'

import { CropImage } from '../atoms/CropImage'

/**
 * 보스 초상 상자. 원형 아이콘 크롭 표대로 자르고 모서리는 상자 크기의 28% 다. 보스 수입 줄은 앱의 `BossPortrait` 처럼 원(`circle`)이다. 표에
 * 없는 보스는 빈 상자다.
 *
 * @example <BossIcon bossKey={boss.bossKey} size={30} faded={boss.done} />
 * @example <BossIcon bossKey={row.bossKey} size={36} shape="circle" />
 */
export function BossIcon({
  bossKey,
  size,
  label,
  faded = false,
  shape = 'rounded',
}: {
  readonly bossKey: string | null
  readonly size: number
  /** 읽어 줄 이름. 옆에 이름 글자가 있으면 주지 않는다 */
  readonly label?: string
  /** 끝낸 보스. 흐리게 둔다 */
  readonly faded?: boolean
  readonly shape?: 'rounded' | 'circle'
}) {
  const portrait = bossPortraitAssetIdOf(bossKey)
  return (
    <span className={`block shrink-0 overflow-hidden bg-panel ${faded ? 'opacity-45' : ''}`} style={{ borderRadius: shape === 'circle' ? size / 2 : size * 0.28 }}>
      <CropImage image={getBossPortraitUrl(portrait)} crop={getBossPortraitIconCrop(portrait)} size={size} label={label} />
    </span>
  )
}
