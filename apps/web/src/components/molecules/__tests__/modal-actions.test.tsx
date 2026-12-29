// 창 아래 주 버튼 밑의 글자 줄. 기다리는 동안 글자를 가리고 그 자리에 스피너를 그려 줄의 폭이 바뀌지 않는지 본다.
import { renderToStaticMarkup } from 'react-dom/server'

import { ModalSecondaryLine } from '../ModalActions'

const noop = () => {}
const line = (patch: { busy?: boolean; disabled?: boolean }) =>
  renderToStaticMarkup(<ModalSecondaryLine secondary={{ label: '삭제', onClick: noop, danger: true, ...patch }} />)

describe('ModalSecondaryLine', () => {
  it('`busy` 면 글자를 가리고 스피너를 그리며 눌리지 않는다. 흐리게 하지 않는다', () => {
    const markup = line({ busy: true })

    expect(markup).toContain('disabled=""')
    expect(markup).toContain('aria-busy="true"')
    expect(markup).toContain('<span class="invisible">삭제</span>')
    expect(markup).toContain('role="status"')
    expect(markup).not.toContain('disabled:opacity-50')
  })

  // 다른 조작을 기다리는 동안 잠긴 줄이다. 이 줄이 기다리는 것이 아니라 스피너가 없다.
  it('`disabled` 만이면 흐려지고 스피너가 없다', () => {
    const markup = line({ disabled: true })

    expect(markup).toContain('disabled=""')
    expect(markup).toContain('disabled:opacity-50')
    expect(markup).toContain('<span>삭제</span>')
    expect(markup).not.toContain('role="status"')
  })
})
