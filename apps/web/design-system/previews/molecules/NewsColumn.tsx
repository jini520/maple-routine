import { NEWS_LINE_CLASS, NewsColumn, NewsLine } from '../../../src/components/molecules/NewsColumn'
import type { Cards } from '../../card'

const noop = () => {}

function Lines() {
  return (
    <>
      {[
        ['1.1.0', '2026. 12. 17.'],
        ['1.0.14', '2026. 11. 20.'],
        ['1.0.13', '2026. 11. 11.'],
      ].map(([text, date]) => (
        <button key={text} type="button" className={NEWS_LINE_CLASS}>
          <NewsLine text={text!} date={date!} />
        </button>
      ))}
    </>
  )
}

export const cards = {
  NewsLine: {
    height: 130,
    width: 420,
    render: () => <Lines />,
  },
  NewsColumn: {
    height: 170,
    width: 420,
    render: () => (
      <NewsColumn label="개발 노트" onOpenAll={noop}>
        <Lines />
      </NewsColumn>
    ),
  },
} satisfies Cards
