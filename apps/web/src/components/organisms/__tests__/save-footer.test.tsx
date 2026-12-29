// 가계부 창 바닥의 저장 줄. 기다리는 동안 스피너가 누른 것에 서는지 본다.
import { renderToStaticMarkup } from 'react-dom/server'

import { SaveFooter } from '../CashbookFields'

const noop = () => {}
const footer = (patch: { saving: boolean; removing?: boolean }) =>
  renderToStaticMarkup(<SaveFooter editing canSave onSave={noop} onDelete={noop} {...patch} />)
const buttons = (markup: string) => [...markup.matchAll(/<button.*?<\/button>/g)].map((match) => match[0])

describe('SaveFooter', () => {
  it('수정을 기다리는 동안 주 버튼이 스피너를 그리고, 삭제는 글자 그대로 눌리지 않는다', () => {
    const [main, remove] = buttons(footer({ saving: true }))

    expect(main).toContain('aria-busy="true"')
    expect(main).toContain('role="status"')
    expect(remove).toContain('disabled=""')
    expect(remove).toContain('<span>삭제</span>')
    expect(remove).not.toContain('role="status"')
  })

  // 스피너는 누른 것에 선다. 주 버튼에 서면 고친 값이 저장되는 것으로 읽힌다.
  it('삭제를 기다리는 동안 스피너가 `삭제` 글자 자리에 서고, 주 버튼은 글자 그대로 잠긴다', () => {
    const [main, remove] = buttons(footer({ saving: true, removing: true }))

    expect(remove).toContain('aria-busy="true"')
    expect(remove).toContain('<span class="invisible">삭제</span>')
    expect(remove).toContain('role="status"')
    expect(main).toContain('disabled=""')
    expect(main).toContain('aria-busy="false"')
    expect(main).toContain('수정')
    expect(main).not.toContain('role="status"')
  })
})
