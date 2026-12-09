import { createRoot } from 'react-dom/client'

import type { Cards } from './card'

/** 카드 문서의 `#root` 에 그 부품의 카드를 그리는 함수. 카드 문서마다 부품 이름을 넘겨 부른다 */
export function mount(cards: Cards, name: string): void {
  const card = cards[name]
  const root = document.getElementById('root')
  if (card === undefined || root === null) throw new Error(`카드가 없다: ${name}`)
  createRoot(root).render(<div className="p-4">{card.render()}</div>)
}
