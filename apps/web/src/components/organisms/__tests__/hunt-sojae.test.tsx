/**
 * @jest-environment jsdom
 */
/**
 * 사냥 소재 칸의 칸 아래 판.
 *
 * 소재는 한 번에 여러 개를 적는 일이 많아 `+10` · `+5` · `+1` 칩을 둔다. 같은 폼의 다른 개수 칩처럼 큰 것이 왼쪽이다. 판은 칸에
 * 초점이 든 동안만 떠서 실제로 그려 초점을 준다.
 */
import { act, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { HuntIncomeForm } from '../HuntIncomeForm'

const noop = () => {}
const characters = [{ ocid: 'ocid-eunho', name: '강은호', level: 299, worldKey: 'scania' }]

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

function form(): ReactElement {
  return (
    <HuntIncomeForm
      dateKey="2026-11-26"
      characters={characters}
      lastHunts={{}}
      typedMesoRates={{}}
      loadMesoRate={() => Promise.resolve({ kind: 'read', percent: 0 })}
      loadHuntFragmentFloor={() => Promise.resolve(0)}
      loadHuntCoreFloors={() => Promise.resolve({})}
      onSave={noop}
      onClose={noop}
    />
  )
}

async function draw(element: ReactElement): Promise<void> {
  await act(async () => {
    root.render(element)
  })
}

async function click(element: Element): Promise<void> {
  await act(async () => {
    ;(element as HTMLElement).click()
  })
}

function sojae(): HTMLInputElement {
  return document.body.querySelector<HTMLInputElement>('input[aria-label="소재"]')!
}

async function focusSojae(): Promise<void> {
  await act(async () => {
    sojae().focus()
  })
}

/** 칸 아래 판에 선 칩의 글자. 판에는 칩 말고 키 안내 줄도 있어 단추만 읽는다 */
function chipLabels(): string[] {
  const panel = document.body.querySelector('[role="group"][aria-label="빠른 입력"]')
  return panel === null ? [] : [...panel.querySelectorAll('button')].map((each) => each.textContent ?? '')
}

function button(text: string): Element {
  return [...document.body.querySelectorAll('button')].find((each) => each.textContent === text)!
}

describe('사냥 소재 칸', () => {
  it('간편 입력의 소재 칸에 초점이 들면 판에 +10 · +5 · +1 칩이 이 차례로 선다', async () => {
    await draw(form())

    await focusSojae()

    expect(chipLabels()).toEqual(['+10', '+5', '+1'])
  })

  it('직접 입력의 소재 칸도 같은 칩이 선다', async () => {
    await draw(form())
    await click(button('직접 입력'))

    await focusSojae()

    expect(chipLabels()).toEqual(['+10', '+5', '+1'])
  })

  // 안 건드린 1 은 앱이 넣은 값이라 덮인다. 앱 카드가 빈 칸으로 열려 칩이 0 에서 더하는 것과 같다.
  it('안 건드린 1 에 칩을 누르면 0 에서 더하고, 이어 누르면 그 값에 더한다', async () => {
    await draw(form())
    await focusSojae()

    await click(button('+5'))
    expect(sojae().value).toBe('5')

    await click(button('+1'))
    expect(sojae().value).toBe('6')
  })
})
