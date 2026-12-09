import { createRoot } from 'react-dom/client'

import { CARD_INSET_PX, type Cards } from './card'

/**
 * 카드 문서의 `#root` 에 그 부품 폴더의 카드를 그리는 함수. 바탕과 글자는 고른 테마의 `bg` · `text` 이고 글꼴은 토큰의 Pretendard 다.
 * 아티팩트의 카드 칸은 테마를 바꿔도 바탕을 칠하지 않아서, 어두운 테마에서 밝은 글자가 흰 바탕에 놓이지 않게 여기서 칠한다
 */
export function mount(cards: Cards, name: string): void {
  const card = cards[name]
  const root = document.getElementById('root')
  if (card === undefined || root === null) throw new Error(`카드가 없다: ${name}`)
  createRoot(root).render(
    <div className="min-h-screen bg-bg text-text" style={{ padding: CARD_INSET_PX, fontFamily: 'var(--font-sans)' }}>
      {card.render()}
    </div>,
  )
}
