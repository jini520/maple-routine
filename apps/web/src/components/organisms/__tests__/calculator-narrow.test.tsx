/**
 * @jest-environment jsdom
 */
// 좁음 · 중간 폭의 웹 주간 보스 수입 계산기. 좁은 폭에서 `결과 저장` 이 바닥 고정 영역으로 옮기고 제목 줄에 `계산 기록` 아이콘만 서는지, 보스
// 카드 머리의 `⋯` 메뉴, 좁음 · 중간 폭에서 캐릭터 카드 목록 대신 서는 초상화 레일을 본다. 넓은 폭은 `calculator.test.tsx` 가 본다.
import type { CalculatorBoss } from '@maple-routine/core/lib/boss/boss-profit-calculator'
import { act, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import type { FrameKind } from '../../../frame/frame-boot'
import { FrameScope } from '../../../frame/use-frame'
import { BossProfitCalculatorBody } from '../../templates/BossProfitCalculatorBody'
import { CalculatorBossCard, CalculatorCharacterCard, CalculatorSaveBar } from '../CalculatorCards'

const noop = () => {}
const EVEN = { myShare: null, sharesTotal: null, splitFeePercent: null }

function boss(bossKey: string): CalculatorBoss {
  return { bossKey, difficulty: 'hard', partySize: 2, shares: EVEN }
}

describe('좁음 · 중간 폭', () => {
  let container: HTMLDivElement
  let root: Root

  beforeAll(() => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  })

  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  const 억 = 100_000_000
  const show = (frame: FrameKind, element: ReactElement) => act(() => root.render(<FrameScope value={frame}>{element}</FrameScope>))

  function page(frame: FrameKind, bosses: readonly CalculatorBoss[] = [boss('lotus')]) {
    show(
      frame,
      <BossProfitCalculatorBody
        faq={null}
        state="ready"
        onOpenRecords={noop}
        onSave={noop}
        characterCards={['아델', '청묘'].map((name, index) => (
          <CalculatorCharacterCard
            key={name}
            character={{ name, level: 298 - index, imageUrl: null }}
            meso={12 * 억}
            chosenBosses={3}
            selected={index === 0}
            onSelect={noop}
          />
        ))}
        bossCard={
          <CalculatorBossCard
            character={{ name: '아델', imageUrl: null }}
            total={12 * 억}
            bosses={bosses}
            countedBosses={bosses.length}
            payoutOf={() => 0}
            onOpenPicker={noop}
            onImport={noop}
            onReset={noop}
            onChangeDifficulty={noop}
            onChangePartySize={noop}
            onOpenParty={noop}
          />
        }
        saveBar={<CalculatorSaveBar character={{ name: '아델', imageUrl: null }} total={12 * 억} onSave={noop} />}
      />,
    )
  }

  const titleRow = () => container.firstElementChild?.firstElementChild
  const saveButtons = () => [...container.querySelectorAll('button')].filter((button) => button.textContent === '결과 저장')
  const characterList = () => container.querySelector('ul[aria-label="캐릭터"]')

  // 앱은 `결과 저장` 이 바닥 고정 영역에 있다. 좁은 폭은 제목 줄에 버튼 둘을 둘 폭이 없다.
  it('좁은 폭에서 결과 저장은 바닥 고정 영역에만 서고, 제목 줄에는 글자를 숨긴 계산 기록 아이콘만 선다', () => {
    page('phone')

    const titleButtons = [...(titleRow()?.querySelectorAll('button') ?? [])]
    expect(titleButtons.map((button) => button.getAttribute('aria-label'))).toEqual(['계산 기록'])
    expect(titleButtons[0].querySelector('span')?.className.split(' ')).toContain('phone:hidden')
    expect(saveButtons()).toHaveLength(1)
    expect(saveButtons()[0].closest('[data-bottom-dock]')).not.toBeNull()
  })

  it('중간 폭에서 결과 저장은 넓은 폭처럼 제목 줄에 서고 바닥 고정 영역이 없다', () => {
    page('mid')

    expect(saveButtons()).toHaveLength(1)
    expect(titleRow()?.contains(saveButtons()[0])).toBe(true)
    expect(container.querySelector('[data-bottom-dock]')).toBeNull()
    expect(container.textContent).toContain('아델 주간 수입')
  })

  // 보스 카드 맨 위의 주간 수입 줄은 좁은 폭에서 바닥 고정 영역으로 옮긴다.
  it('좁은 폭의 보스 카드는 주간 수입 줄이 없고, 머리 줄의 ⋯ 메뉴가 스케줄러 데이터 가져오기와 지울 보스가 있을 때의 초기화를 담는다', () => {
    const items = () => [...container.querySelectorAll('[role="menuitem"]')].map((item) => item.textContent)
    const openMenu = () => act(() => container.querySelector<HTMLButtonElement>('button[aria-haspopup="menu"]')?.click())

    page('phone')
    const card = container.querySelector('section[aria-label="아델 보스"]')
    expect(card?.textContent).not.toContain('주간 수입')
    expect([...(card?.querySelectorAll('button') ?? [])].map((button) => button.textContent)).not.toContain('초기화')
    openMenu()
    expect(items()).toEqual(['스케줄러 데이터 가져오기', '초기화'])

    // 같은 트리를 다시 그리면 펼친 메뉴가 남는다. 비우고 다시 그린다.
    act(() => root.render(null))
    page('phone', [])
    openMenu()
    expect(items()).toEqual(['스케줄러 데이터 가져오기'])
  })

  it.each(['phone', 'mid'] as const)('%s 폭에서 캐릭터 카드 목록 대신 옆으로 미는 앱 레일이 서고, 고른 칸만 눌리며 나머지 칸은 흐리다', (frame) => {
    page(frame)

    expect(characterList()?.className.split(' ')).toContain('overflow-x-auto')
    const cells = [...(characterList()?.querySelectorAll('button[aria-pressed]') ?? [])]
    expect(cells.map((cell) => cell.getAttribute('aria-pressed'))).toEqual(['true', 'false'])
    expect(cells.map((cell) => cell.closest('li')?.style.opacity)).toEqual(['1', '0.3'])
    // 앱 계산기 레일처럼 진행 링이 없고 둥근 글자에 레벨과 이름이 선다. 금액은 바닥 고정 영역 · 보스 카드가 고른 캐릭터의 것만 보인다.
    expect(characterList()?.querySelectorAll('[data-ring="empty"]')).toHaveLength(2)
    expect(characterList()?.querySelectorAll('[data-ring="track"]')).toHaveLength(0)
    expect(cells[0].getAttribute('aria-label')).toBe('Lv.298 아델')
    expect(characterList()?.textContent).not.toContain('12억')
  })
})
