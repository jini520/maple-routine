import type { ReactNode } from 'react'

import { cardWidth, type Cards } from '../../card'
import { DESIGN_SCREEN_LAYOUT } from '../../device'
import { Button } from '../../parts/atoms/Button'
import { Text } from '../../parts/atoms/Text'
import { PageHeader, PageHeaderTitleRow } from '../../parts/templates/PageHeader'

/** Figma 머리의 제목과 갱신 시각. 시각은 `DataFreshness` 카드와 같다 */
const TITLE = '보스 수입'
const FETCHED_AT = '2026-12-09T12:34:56'
const WIDTH = DESIGN_SCREEN_LAYOUT.windowWidthPx

function noop(): void {}

function Label(props: { children: string }): React.JSX.Element {
  return <span className="text-xs text-text-muted">{props.children}</span>
}

function Header(props: { trailing?: ReactNode }): React.JSX.Element {
  return (
    <div className="flex flex-col" style={{ width: WIDTH }}>
      <PageHeader>
        <PageHeaderTitleRow fetchedAt={FETCHED_AT} trailing={props.trailing}>
          <Text className="text-lg font-bold text-text">{TITLE}</Text>
        </PageHeaderTitleRow>
      </PageHeader>
    </div>
  )
}

export const cards: Cards = {
  PageHeader: {
    height: 140,
    width: cardWidth(WIDTH * 2 + 24),
    render: () => (
      <div className="flex flex-row gap-6">
        <div className="flex flex-col gap-1">
          <Label>PageHeader</Label>
          <Header />
        </div>
        <div className="flex flex-col gap-1">
          <Label>PageHeader · trailing</Label>
          <Header
            trailing={
              <Button variant="soft" size="sm" onPress={noop}>
                확인
              </Button>
            }
          />
        </div>
      </div>
    ),
  },
}
