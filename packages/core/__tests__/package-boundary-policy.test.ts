/**
 * core 가 가져오는 것의 경계를 지키는 검사.
 *
 * core 는 앱(React Native)과 웹이 함께 쓴다. 그래서 제품 소스는 플랫폼 패키지(`react-native` · `expo-*` 등)를 가져오지 않는다.
 * 플랫폼이 하는 일은 `native/ports.ts` 의 포트로 받고, 어댑터는 앱이 꽂는다.
 * 바깥 패키지는 core `package.json` 의 `dependencies` 에 적은 것만 허용한다. 새 패키지를 막는 쪽이 기본이어야 플랫폼 패키지가
 * 모르는 사이에 들어오지 않는다. 상대 경로도 core 폴더 밖(앱)을 가리키지 않는다.
 *
 * 테스트 파일은 뺀다. core 의 테스트는 아직 앱의 jest 환경에서 돌고, 일부는 RN 으로 훅을 그리거나 앱의 테스트 도구를 쓴다.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'

import ts from 'typescript'

const CORE = path.resolve(__dirname, '..')
const TEST_DIRS = new Set(['__tests__', '__fixtures__', '__mocks__', 'node_modules'])
const PLATFORM_SUFFIX = /\.(native|ios|android|web)\.tsx?$/

/** core 의 제품 소스(`.ts` · `.tsx`)의 절대 경로. 테스트 폴더와 테스트 파일은 뺀다. */
function productSourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = path.join(dir, entry)
    if (statSync(full).isDirectory()) return TEST_DIRS.has(entry) ? [] : productSourceFiles(full)
    return /\.tsx?$/.test(entry) && !/\.(test|spec|d)\.tsx?$/.test(entry) ? [full] : []
  })
}

/** 소스 하나가 가져오는 모듈 지정자. 정적 import · re-export · 동적 import · require 를 모두 센다. 타입 전용도 센다. */
function specifiersOf(file: string): string[] {
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true)
  const out: string[] = []
  const visit = (node: ts.Node): void => {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier !== undefined) {
      out.push((node.moduleSpecifier as ts.StringLiteral).text)
    } else if (
      ts.isCallExpression(node) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        (ts.isIdentifier(node.expression) && node.expression.text === 'require')) &&
      node.arguments.length > 0 &&
      ts.isStringLiteralLike(node.arguments[0])
    ) {
      out.push(node.arguments[0].text)
    } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument) && ts.isStringLiteral(node.argument.literal)) {
      out.push(node.argument.literal.text)
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  return out
}

/** 바깥 패키지 지정자의 패키지 이름. `@scope/name/sub` 는 `@scope/name` 이다. */
function packageName(specifier: string): string {
  const parts = specifier.split('/')
  return specifier.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0]
}

const FILES = productSourceFiles(CORE)
const DEPENDENCIES = Object.keys(
  (JSON.parse(readFileSync(path.join(CORE, 'package.json'), 'utf8')) as { dependencies: Record<string, string> }).dependencies,
)

describe('core 가 가져오는 것', () => {
  it('검사할 파일이 실제로 있다', () => {
    // 경로가 틀려 0개를 훑고도 통과하는 일을 막는다.
    expect(FILES.length).toBeGreaterThan(400)
    expect(FILES.map((file) => specifiersOf(file)).flat().length).toBeGreaterThan(1000)
  })

  it('바깥 패키지는 core package.json 의 dependencies 에 적은 것만 가져온다', () => {
    const violations = FILES.flatMap((file) =>
      specifiersOf(file)
        .filter((specifier) => !specifier.startsWith('.') && !DEPENDENCIES.includes(packageName(specifier)))
        .map((specifier) => `${path.relative(CORE, file)}: ${specifier}`),
    )

    expect(violations).toEqual([])
  })

  it('상대 경로는 core 폴더 밖을 가리키지 않는다', () => {
    const violations = FILES.flatMap((file) =>
      specifiersOf(file)
        .filter((specifier) => specifier.startsWith('.'))
        .filter((specifier) => !path.resolve(path.dirname(file), specifier).startsWith(CORE + path.sep))
        .map((specifier) => `${path.relative(CORE, file)}: ${specifier}`),
    )

    expect(violations).toEqual([])
  })

  it('플랫폼 접미사 파일은 타입만 담는다', () => {
    // 접미사 파일은 번들러가 플랫폼마다 골라 실으므로, 값이 들어가면 위 두 검사를 거치지 않은 플랫폼 코드가 된다.
    // 타입만 담으면 실리는 코드가 없다. 지금은 번들 그림의 참조 타입(`types/image-asset.native.ts`)이 RN 과 웹에서 달라 하나 있다.
    const runtime = FILES.filter((file) => PLATFORM_SUFFIX.test(file)).flatMap((file) => {
      const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true)
      return source.statements
        .filter(
          (statement) =>
            !ts.isTypeAliasDeclaration(statement) &&
            !ts.isInterfaceDeclaration(statement) &&
            !(ts.isImportDeclaration(statement) && statement.importClause?.isTypeOnly === true) &&
            !(ts.isExportDeclaration(statement) && statement.isTypeOnly),
        )
        .map((statement) => `${path.relative(CORE, file)}: ${statement.getText(source).split('\n')[0]}`)
    })

    expect(runtime).toEqual([])
  })
})
