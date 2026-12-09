/**
 * 빠른 이동 위젯의 브라우저 판. 사용자가 고른 화면을 칸 하나씩 여는 타일.
 *
 * 칸 아래 이름은 9px 짧은 이름이다. 한 줄에 다섯 칸이면 칸 폭이 60px 안팎이라 그보다 크면 `캐릭터 관리` 가 한 줄에 안 들어간다.
 * 캔버스는 한 장면이라 칸을 눌러도 화면이 열리지 않고, `편집` 을 눌러도 고르는 시트가 뜨지 않는다
 */
import { QUICK_LINK_NAMES, QUICK_LINKS_PER_ROW, onlyOpenable } from '@maple-routine/core/features/quick-links/config'
import type { QuickLinkId } from '@maple-routine/core/types/quick-links'

import type { WidgetProps } from '../../../../src/app/today/widgets/types'
import { Pressable, View } from '../../../native'
import { PencilIcon } from '../../../parts/atoms/Icon'
import { Text } from '../../../parts/atoms/Text'
import { useThemeAppearance } from '../../../theme'
import { QuickLinkBetaBadge } from '../QuickLinkBetaBadge'
import { QUICK_LINK_ICONS, useCanOpenQuickLink, useQuickLinkColors } from '../quick-links'

function chunk(ids: readonly QuickLinkId[]): QuickLinkId[][] {
  const rows: QuickLinkId[][] = []
  for (let at = 0; at < ids.length; at += QUICK_LINKS_PER_ROW) rows.push(ids.slice(at, at + QUICK_LINKS_PER_ROW))
  return rows
}

export function QuickLinksWidget({ data }: WidgetProps): React.JSX.Element {
  const canOpen = useCanOpenQuickLink()
  const { tint, ink } = useQuickLinkColors()
  const { definition } = useThemeAppearance()

  return (
    <View testID="widget-quick-links" className="gap-2.5 p-3">
      <View className="flex-row items-center">
        <Text className="flex-1 text-11 font-bold text-text-muted">빠른 이동</Text>
        <Pressable role="button" aria-label="빠른 이동 편집" className="flex-row items-center gap-[3px]">
          <PencilIcon className="h-3 w-3 text-text-muted" strokeWidth={2.2} aria-hidden />
          <Text className="text-xs text-text-muted">편집</Text>
        </Pressable>
      </View>
      <View className="gap-3">
        {chunk(onlyOpenable(data.quickLinks, canOpen).ids).map((row, rowIndex) => (
          <View key={row[0]} testID={`quick-links-row-${rowIndex}`} className="flex-row">
            {row.map((id) => {
              const Icon = QUICK_LINK_ICONS[id]
              return (
                <Pressable key={id} role="button" aria-label={QUICK_LINK_NAMES[id].name} className="w-1/5 items-center gap-[5px]">
                  <View className="h-12 w-12 items-center justify-center rounded-full" style={{ backgroundColor: tint }}>
                    <Icon color={ink} size={21} strokeWidth={1.9} aria-hidden />
                    {QUICK_LINK_NAMES[id].beta === true && <QuickLinkBetaBadge ring={definition.surface} />}
                  </View>
                  <Text className="text-9 text-text-muted" numberOfLines={1}>
                    {QUICK_LINK_NAMES[id].short}
                  </Text>
                </Pressable>
              )
            })}
          </View>
        ))}
      </View>
    </View>
  )
}
