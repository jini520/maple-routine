import { faqSheetOf, faqsTable } from '@maple-routine/core/lib/faq/faqs'

import { cardWidth, type Cards } from '../../card'
import { DESIGN_SCREEN_LAYOUT } from '../../device'
import { Text } from '../../parts/atoms/Text'
import { FaqButton } from '../../parts/organisms/FaqSheet'

/** 시트를 연 장면 상자. 휴대폰 폭이고, 묶음의 문항이 다 보이는 높이다 */
const SCENE = { width: DESIGN_SCREEN_LAYOUT.windowWidthPx, height: 540 }

/** 컨텐츠 스케줄러 화면의 FAQ 묶음. 묶음은 게임 데이터 fixture 의 `faqs` 칸에서 읽는다 */
function contentFaq(): ReturnType<typeof faqSheetOf> {
  return faqSheetOf(faqsTable.get(), 'content')
}

function Label(props: { children: string }): React.JSX.Element {
  return <span className="text-xs text-text-muted">{props.children}</span>
}

/** 화면 머리 제목과 그 오른쪽의 물음표 */
function TitleRow(props: { initialOpen?: boolean }): React.JSX.Element {
  const sheet = contentFaq()
  return (
    <>
      <Text className="shrink-0 text-lg font-bold text-text">{sheet?.title ?? ''}</Text>
      <FaqButton sheet={sheet} initialOpen={props.initialOpen} />
    </>
  )
}

export const cards: Cards = {
  FaqSheet: {
    height: 680,
    width: cardWidth(SCENE.width),
    render: () => (
      <div className="flex flex-col gap-6">
        <div className="flex flex-row gap-10">
          <div className="flex flex-col gap-1">
            <Label>FaqButton · icon</Label>
            <div className="flex flex-row items-center">
              <TitleRow />
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <Label>FaqButton · text</Label>
            <FaqButton sheet={contentFaq()} variant="text" />
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <Label>FaqSheet</Label>
          {/* 제목 줄은 자리 잡지 않은 상자라서 시트 층이 그 위의 장면 상자를 덮는다 */}
          <div className="relative self-start overflow-hidden rounded-[12px] bg-bg px-4 py-3" style={SCENE}>
            <div className="flex flex-row items-center">
              <TitleRow initialOpen />
            </div>
          </div>
        </div>
      </div>
    ),
  },
}
