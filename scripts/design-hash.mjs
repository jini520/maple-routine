// 디자인 기록(앱 `apps/mobile/scripts/design-record.json` · 웹 `apps/web/scripts/design-record.json`)이 소스를 견주는 해시.
// 주석과 공백만 바뀐 소스는 그림을 다시 맞출 일이 아니어서, 둘을 걷은 토큰으로 해시한다.
import { createHash } from 'node:crypto'

import ts from 'typescript'

/** JSX 글자가 화면에 그리는 값. React 처럼 줄바꿈이 낀 앞뒤 공백을 걷고 줄을 공백 하나로 잇는다 */
function jsxText(text) {
  const lines = text.split(/\r?\n/)
  return lines
    .map((line, i) => {
      let out = line
      if (i > 0) out = out.replace(/^\s+/, '')
      if (i < lines.length - 1) out = out.replace(/\s+$/, '')
      return out
    })
    .filter((line) => line.length > 0)
    .join(' ')
}

/** 주석과 공백을 걷은 토큰. 글자 안의 공백은 화면에 보이는 값이라 남긴다 */
export function codeTokens(text, fileName) {
  const kind = fileName.endsWith('.tsx') ? ts.ScriptKind.TSX : fileName.endsWith('.ts') ? ts.ScriptKind.TS : ts.ScriptKind.JS
  const file = ts.createSourceFile(fileName, text, ts.ScriptTarget.Latest, false, kind)
  const out = []
  const visit = (node) => {
    // `getChildren` 은 JSDoc 주석도 자식으로 낸다
    if (node.kind >= ts.SyntaxKind.FirstJSDocNode && node.kind <= ts.SyntaxKind.LastJSDocNode) return
    // 비어 있는 `{/* … */}` 는 JSX 주석이다
    if (node.kind === ts.SyntaxKind.JsxExpression && !node.expression) return
    if (node.kind === ts.SyntaxKind.JsxText) {
      const value = jsxText(node.getText(file))
      if (value) out.push(value)
      return
    }
    const children = node.getChildren(file)
    if (children.length > 0) {
      children.forEach(visit)
    } else if (node.kind !== ts.SyntaxKind.EndOfFileToken) {
      out.push(node.getText(file))
    }
  }
  visit(file)
  return out.join('\u0001')
}

/** 주석을 걷고 공백을 하나로 줄인 CSS */
export function cssTokens(text) {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** `[이름, 본문]` 목록의 해시 16자리 */
export function digest(parts) {
  const hash = createHash('sha256')
  for (const [name, body] of parts) hash.update(`${name}\u0000${body}\u0000`)
  return hash.digest('hex').slice(0, 16)
}
