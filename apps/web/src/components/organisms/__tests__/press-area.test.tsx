/**
 * @jest-environment jsdom
 */
// 웹 칸의 누르는 자리. 칸 이름이나 여백을 눌러도 그 칸이 받는지 본다. 브라우저는 `<label>` 을 누르면 그 `control` 에 초점을 주는데
// jsdom 은 초점까지 옮기지 않는다. 그래서 `<label>` 로 감싼 줄은 `control` 이 그 칸인지 보고, 단추가 든 줄은 눌러서 초점이 간 칸을 본다.
import { act, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import type { InputCardRequest } from '@maple-routine/core/features/input-card/store'
import { BossIncomeTransferForm } from '../BossIncomeTransferForm'
import { HuntIncomeForm } from '../HuntIncomeForm'
import { ItemSplitShareCard } from '../ItemSplitCards'
import { PartySizeModal } from '../PartySizeModal'
import { PriceEntryStep } from '../PriceEntryStep'
import type { ItemSplit } from '@maple-routine/core/features/item-split/use-item-split'

const noop = () => {}
const characters = [
  { ocid: 'ocid-eunho', name: '강은호', level: 299, worldKey: 'scania' },
  { ocid: 'ocid-cannon', name: '진격캐넌', level: 305, worldKey: 'luna' },
]

let host: HTMLDivElement
let root: Root

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
})

beforeEach(() => {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

async function draw(element: ReactElement): Promise<void> {
  await act(async () => {
    root.render(element)
  })
}

/** `글자` 를 적은 요소 */
function textNode(text: string): HTMLElement {
  const found = [...document.body.querySelectorAll<HTMLElement>('span, p, h2, button')].find((each) => each.textContent === text)
  if (found === undefined) throw new Error(`'${text}' 를 적은 요소가 없다`)
  return found
}

/** `글자` 를 감싼 `<label>` 이 가리키는 칸의 이름. 감싼 `<label>` 이 없으면 `null` */
function controlOf(text: string): string | null {
  return textNode(text).closest('label')?.control?.getAttribute('aria-label') ?? null
}

async function click(element: Element): Promise<void> {
  await act(async () => {
    element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  })
}

function focusedName(): string | null {
  return document.activeElement?.getAttribute('aria-label') ?? null
}

function split(mode: ItemSplit['mode']): ItemSplit {
  return {
    unit: 'base',
    selectUnit: noop,
    saleText: '',
    typeSale: noop,
    addSale: noop,
    clearSale: noop,
    salePriceMeso: 0,
    mode,
    selectMode: noop,
    partySize: 2,
    setPartySize: noop,
    percentText: '50',
    typePercent: noop,
    saleFeePercent: 3,
    setSaleFeePercent: noop,
    splitFeePercent: 3,
    setSplitFeePercent: noop,
    transfer: null,
  }
}

const 비율 = { label: '분배 비율', mode: 'ratio' as const, partySize: 2, myShare: 2, sharesTotal: 3, maxPartySize: 6 }

// 스테퍼가 선 `기본` 줄을 `<label>` 로 감싸면 빈 곳을 누를 때 `−` 가 눌린다.
describe('% 줄은 `비율` 일 때만 줄 전체가 % 칸이다', () => {
  it('판매 분배금 계산기', async () => {
    await draw(<ItemSplitShareCard split={split('비율')} />)
    expect(controlOf('분배 비율')).toBe('분배 비율 내 몫')

    await draw(<ItemSplitShareCard split={split('기본')} />)
    expect(controlOf('파티 인원')).toBeNull()
  })

  it('파티 인원 창의 `결정석` 줄', async () => {
    await draw(
      <PartySizeModal
        bossKey="lotus"
        bossName="스우"
        difficulties={['normal', 'hard', 'extreme']}
        difficulty="hard"
        partySize={2}
        maxPartySize={6}
        shares={{ crystalMyShare: 2, crystalSharesTotal: 3, splitFeePercent: null }}
        onApply={noop}
        onClose={noop}
      />,
    )

    expect(controlOf('결정석')).toBe('결정석 내 몫')
  })

  it('가격 입력 창', async () => {
    const request = { label: '가격', value: '', onConfirm: noop, share: 비율 } as InputCardRequest
    await draw(<PriceEntryStep request={request} />)
    expect(controlOf('분배 비율')).toBe('분배 비율 내 몫')

    await draw(<PriceEntryStep key="even" request={{ ...request, share: { ...비율, mode: 'even' } }} />)
    expect(controlOf('파티 인원')).toBeNull()
  })
})

describe('사냥 폼', () => {
  function form(loadMesoRate: () => Promise<{ kind: 'fallback'; percent: number } | { kind: 'read'; percent: number }>): ReactElement {
    return (
      <HuntIncomeForm
        dateKey="2026-11-26"
        characters={characters}
        lastHunts={{}}
        typedMesoRates={{}}
        loadMesoRate={loadMesoRate}
        loadHuntFragmentFloor={() => Promise.resolve(0)}
        loadHuntCoreFloors={() => Promise.resolve({})}
        onSave={noop}
        onClose={noop}
      />
    )
  }

  async function pickCharacter(): Promise<void> {
    await click(document.body.querySelector('[aria-label="캐릭터 고르기"]')!)
    await click([...document.body.querySelectorAll('[role="option"]')].find((each) => each.textContent?.includes('강은호'))!)
  }

  it('조각 칸의 머리 줄은 그림 · 이름째 개수 칸이다', async () => {
    await draw(form(() => Promise.resolve({ kind: 'read', percent: 0 })))

    expect(controlOf('솔 에르다 조각')).toBe('솔 에르다 조각')
  })

  it('메소 획득량은 줄 이름을 눌러도 메획 칸이 초점을 받는다', async () => {
    await draw(form(() => Promise.resolve({ kind: 'read', percent: 161 })))
    await pickCharacter()

    await click(textNode('메소 획득량'))

    expect(focusedName()).toBe('메소 획득량')
  })

  // 캐릭터를 고르기 전에는 칠 메획이 없는 줄이다. 스테퍼 가운데 칸이 받으면 소재를 고치는 줄로 바뀐다.
  it('캐릭터를 고르기 전에는 메소 획득량 줄 이름을 눌러도 아무 칸도 초점을 받지 않는다', async () => {
    await draw(form(() => Promise.resolve({ kind: 'read', percent: 149 })))

    await click(textNode('메소 획득량'))

    expect(document.activeElement).toBe(document.body)
  })
})

// 체크가 든 줄이라 `<label>` 로 감싸면 누름이 체크로 간다.
describe('주간 보스 수입 이전 폼의 `옮길 메소` 줄', () => {
  async function drawForm(): Promise<void> {
    await draw(<BossIncomeTransferForm dateKey="2026-11-26" characters={characters} lastBossIncomeTransfers={{}} onSave={noop} onClose={noop} />)
  }

  it('줄 이름을 누르면 금액 칸이 초점을 받는다', async () => {
    await drawForm()

    await click(textNode('옮길 메소'))

    expect(focusedName()).toBe('옮길 메소')
  })

  it('줄 안의 체크를 누르면 금액 칸으로 초점이 가지 않는다', async () => {
    await drawForm()

    await click(textNode('이번주 보스\n수입 옮기기'))

    expect(focusedName()).not.toBe('옮길 메소')
  })
})

// 상자는 44 인데 안쪽 단추는 28 이라 위아래 여백을 누르면 아무 일도 없었다.
describe('고르는 칸', () => {
  it('상자의 여백을 누르면 목록이 열린다', async () => {
    await draw(<BossIncomeTransferForm dateKey="2026-11-26" characters={characters} lastBossIncomeTransfers={{}} onSave={noop} onClose={noop} />)
    const trigger = document.body.querySelector('[aria-label="받는 캐릭터 고르기"]')!

    await click(trigger.parentElement!)

    expect(trigger.getAttribute('aria-expanded')).toBe('true')
  })
})
