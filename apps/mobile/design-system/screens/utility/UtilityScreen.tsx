/**
 * 유틸리티의 브라우저 판. `데이터` 묶음의 MASPI 와 `계산기` 묶음의 두 계산기를 카드로 늘어놓은 도구 목록이다.
 *
 * 앱은 카드 바탕의 방사 그라데이션과 밝게의 흰 빛을 SVG 로, 밝게의 비스듬한 바탕을 `LinearGradient` 로 그린다. 브라우저 판은 같은 색과 자리를
 * CSS 그라데이션으로 그린다. Figma 가 카드를 따로 그려 그 조각을 `ToolCard` 로도 내보낸다
 */
import { TOOL_CARD_DARK_STOPS, TOOL_CARD_LIGHT_DESCRIPTION_OPACITY, TOOL_CARDS, type ToolCard as ToolCardData, type ToolCardId } from '@maple-routine/core/constants/tool-cards'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import type { ImageAssetRef } from '@maple-routine/core/types/image-asset'

import { TOOL_CARD_GAP_PX, toolCardColumns, toolGroupWidth } from '../../../src/app/utility/tablet-columns'
import bossProfitIllustration from '../../../src/assets/utility/boss-profit-calculator.webp'
import itemSplitIllustration from '../../../src/assets/utility/item-split.webp'
import maspiIllustration from '../../../src/assets/utility/maspi.webp'
import type { ThemeMode } from '../../../src/types/theme'
import { useDesignLayout } from '../../device'
import { imageUri } from '../../image'
import { Pressable, View } from '../../native'
import { Badge } from '../../parts/atoms/Badge'
import { Text } from '../../parts/atoms/Text'
import { ColumnGrid } from '../../parts/molecules/ColumnGrid'
import { FaqButton } from '../../parts/organisms/FaqSheet'
import { PageHeader, PageHeaderTitleRow } from '../../parts/templates/PageHeader'
import { ScreenScroll } from '../../parts/templates/ScreenScroll'
import { useThemeAppearance } from '../../theme'

interface Tool {
  card: ToolCardData
  /** 그림과 `ART_BOX` 안에 비율대로 맞춘 크기 */
  art: { source: ImageAssetRef; width: number; height: number }
}

/** 카드 높이. 그림을 세로 가운데에 둘 때 쓴다 */
const CARD_HEIGHT = 108
/** 그림이 들어가는 오른쪽 상자. 그림은 이 안에 비율을 지켜 맞추고 오른쪽 끝에 붙인다 */
const ART_BOX = { width: 112, height: 92, right: 12 } as const
/** 글자가 그림과 겹치지 않도록 비워 두는 오른쪽 폭. 그림 상자와 그 사이 8 이다 */
const TEXT_RIGHT_GAP = ART_BOX.right + ART_BOX.width + 8
/** 밝게 카드 오른쪽 위의 흰 빛. 카드 오른쪽 끝에서 10 안쪽, 위로 20 나간 원이다 */
const GLOW = { size: 160, right: 10, top: -20 } as const
const FILL = { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 } as const

/** 도구별 카드 색 · 설명(core `TOOL_CARDS`)과 그림 */
export const TOOLS = {
  maspi: { card: TOOL_CARDS.maspi, art: { source: maspiIllustration, width: 99, height: 92 } },
  itemSplit: { card: TOOL_CARDS.itemSplit, art: { source: itemSplitIllustration, width: 102, height: 92 } },
  bossProfit: { card: TOOL_CARDS.bossProfit, art: { source: bossProfitIllustration, width: 112, height: 83 } },
} as const satisfies Record<ToolCardId, Tool>

function noop(): void {}

/** 단어 단위로 줄바꿈하는 글자 줄. 단어마다 `Text` 를 두어 줄바꿈이 단어 경계에서만 일어난다 */
function WordWrapRow(props: { text: string; className: string; color: string; opacity?: number; children?: React.ReactNode }): React.JSX.Element {
  return (
    <View className="flex-row flex-wrap items-center gap-x-1">
      {props.text.split(' ').map((word, index) => (
        <Text key={`${word}-${index}`} className={props.className} style={{ color: props.color, opacity: props.opacity }}>
          {word}
        </Text>
      ))}
      {props.children}
    </View>
  )
}

/**
 * 도구 카드 하나. 왼쪽에 이름과 설명, 오른쪽에 그림이다
 * @example <ToolCard tool={TOOLS.maspi} mode="light" />
 */
export function ToolCard(props: { tool: Tool; mode: ThemeMode }): React.JSX.Element {
  const { tool, mode } = props
  const { card } = tool
  const ink = mode === 'dark' ? card.dark.ink : card.light.ink
  const descriptionColor = mode === 'dark' ? card.dark.description : card.light.ink
  const descriptionOpacity = mode === 'dark' ? undefined : TOOL_CARD_LIGHT_DESCRIPTION_OPACITY
  // 앱의 SVG 방사 그라데이션은 상자 비율대로 늘어난 타원이라 CSS 의 `ellipse closest-side` 와 같다
  const darkBackdrop = `radial-gradient(ellipse closest-side at 50% 50%, ${card.dark.backdrop.map((color, index) => `${color} ${TOOL_CARD_DARK_STOPS[index]}%`).join(', ')})`
  // 앱의 `LinearGradient` 는 왼쪽 위에서 오른쪽 아래로 상자 비율대로 늘어나 CSS 의 `to bottom right` 와 같다
  const lightBackdrop = `linear-gradient(to bottom right, ${card.light.backdrop.join(', ')})`

  return (
    <Pressable
      role="button"
      aria-label={card.name}
      onPress={noop}
      className="h-[108px] justify-center overflow-hidden rounded-3xl pl-5"
      style={{ paddingRight: TEXT_RIGHT_GAP }}
    >
      {mode === 'dark' ? (
        <View style={{ ...FILL, backgroundImage: darkBackdrop }} />
      ) : (
        <>
          <View style={{ ...FILL, backgroundImage: lightBackdrop }} />
          <View
            style={{
              position: 'absolute',
              right: GLOW.right,
              top: GLOW.top,
              width: GLOW.size,
              height: GLOW.size,
              backgroundImage: 'radial-gradient(circle closest-side, rgba(255, 255, 255, 0.95), rgba(255, 255, 255, 0))',
            }}
          />
        </>
      )}
      <img
        src={imageUri(tool.art.source)}
        alt=""
        aria-hidden
        style={{
          position: 'absolute',
          right: ART_BOX.right,
          top: (CARD_HEIGHT - tool.art.height) / 2,
          width: tool.art.width,
          height: tool.art.height,
          maxWidth: 'none',
        }}
      />
      <WordWrapRow text={card.name} className="text-base font-bold" color={ink}>
        {card.beta && (
          <Badge variant="primary" size="sm" className="ml-0.5">
            beta
          </Badge>
        )}
      </WordWrapRow>
      <View className="mt-1.5">
        {card.description.map((line) => (
          <WordWrapRow key={line} text={line} className="text-sm" color={descriptionColor} opacity={descriptionOpacity} />
        ))}
      </View>
    </Pressable>
  )
}

/** 분류 하나. 섹션 제목 아래에 카드를 10 씩 띄워 `columns` 열로 놓는다 */
function ToolGroup(props: { title: string; columns: number; width?: number; children: React.ReactNode }): React.JSX.Element {
  return (
    <View className="gap-2" style={{ width: props.width }}>
      <Text className="px-1 text-sm font-bold text-text">{props.title}</Text>
      <View className="gap-2.5">
        <ColumnGrid columns={props.columns} gapPx={TOOL_CARD_GAP_PX}>
          {props.children}
        </ColumnGrid>
      </View>
    </View>
  )
}

/**
 * 유틸리티 화면
 * @example <UtilityScreen />
 */
export function UtilityScreen(): React.JSX.Element {
  const faq = useFaqSheet('utility')
  const { mode } = useThemeAppearance().definition
  const layout = useDesignLayout()
  const columns = toolCardColumns(layout)
  // 세 장이 한 줄이면 두 분류가 나란히 서서, 분류마다 자기 카드 수만큼의 폭과 열을 갖는다
  const sideBySide = columns === 3
  const groupOf = (count: number) => (sideBySide ? { columns: count, width: toolGroupWidth(layout.bodyWidthPx, count) } : { columns })

  return (
    <View testID="screen-Utility" className="flex-1">
      <ScreenScroll
        header={
          <PageHeader>
            <PageHeaderTitleRow>
              <Text className="text-lg font-bold text-text">유틸리티</Text>
              <FaqButton sheet={faq} />
            </PageHeaderTitleRow>
          </PageHeader>
        }
      >
        <View className={sideBySide ? 'flex-row gap-2.5 px-4 pb-4' : 'gap-4 px-4 pb-4'}>
          <ToolGroup title="데이터" {...groupOf(1)}>
            <ToolCard tool={TOOLS.maspi} mode={mode} />
          </ToolGroup>
          <ToolGroup title="계산기" {...groupOf(2)}>
            <ToolCard tool={TOOLS.itemSplit} mode={mode} />
            <ToolCard tool={TOOLS.bossProfit} mode={mode} />
          </ToolGroup>
        </View>
      </ScreenScroll>
    </View>
  )
}
