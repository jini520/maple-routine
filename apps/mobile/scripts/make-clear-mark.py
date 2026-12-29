# -*- coding: utf-8 -*-
"""스케줄러 타일의 `CLEAR` 를 SVG 패스 하나로 뽑아 `packages/tokens/clear-mark.ts` 를 쓴다. 저장소 루트에서 돌린다.

    uv run --with fonttools --with brotli --with uharfbuzz python apps/mobile/scripts/make-clear-mark.py \
        node_modules/@fontsource/kalam/files/kalam-latin-700-normal.woff2

서체는 웹 타일이 쓰는 Kalam 700(OFL-1.1)이다. 앱에 글꼴 파일을 더하면 네이티브 지문이 바뀌어 OTA 로 낼 수 없어서 패스로 그린다.

패스의 좌표는 글자 줄 상자 기준이다. 왼쪽 위가 (0, 0) 이고 아래가 y 양수다. 상자 높이는 웹의 `text-base`(크기 16 · 줄 높이 23)와 같은
비율이라, 상자를 웹 글자의 줄 상자 자리에 놓으면 글자가 같은 자리에 선다.
"""
import io
import sys
from pathlib import Path

import uharfbuzz as hb
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

TEXT = 'CLEAR'
LINE_HEIGHT_RATIO = 23 / 16
REPO = Path(__file__).resolve().parents[3]
OUT = REPO / 'packages' / 'tokens' / 'clear-mark.ts'


def main(font_path: str) -> None:
    font = TTFont(font_path)
    font.flavor = None
    upm = font['head'].unitsPerEm
    ascent, descent = font['hhea'].ascent, font['hhea'].descent
    line_height = upm * LINE_HEIGHT_RATIO
    baseline = (line_height - (ascent - descent)) / 2 + ascent

    data = io.BytesIO()
    font.save(data)
    buffer = hb.Buffer()
    buffer.add_str(TEXT)
    buffer.guess_segment_properties()
    hb.shape(hb.Font(hb.Face(data.getvalue())), buffer)

    glyph_set = font.getGlyphSet()
    pen = SVGPathPen(glyph_set, ntos=lambda v: f'{v:.0f}')
    x = 0
    for info, position in zip(buffer.glyph_infos, buffer.glyph_positions):
        transform = (1, 0, 0, -1, x + position.x_offset, baseline - position.y_offset)
        glyph_set[font.getGlyphName(info.codepoint)].draw(TransformPen(pen, transform))
        x += position.x_advance

    lines = [
        '/**',
        ' * 스케줄러 타일의 `CLEAR` 글자 패스(Kalam 700, OFL-1.1). `apps/mobile/scripts/make-clear-mark.py` 가 만든다. 손으로 고치지 않는다.',
        ' *',
        ' * 좌표는 글자 줄 상자 기준이고 왼쪽 위가 (0, 0) 이다. 웹은 같은 글자를 글꼴로 그린다.',
        ' */',
        '',
        '/** 글자 크기 1 이 차지하는 단위 */',
        f'export const CLEAR_MARK_UNITS_PER_EM = {upm}',
        f'export const CLEAR_MARK_WIDTH = {x}',
        '/** 줄 상자의 높이 */',
        f'export const CLEAR_MARK_HEIGHT = {line_height:g}',
        '/** 웹 `--color-media-clear` 와 같은 색 */',
        "export const CLEAR_MARK_COLOR = '#9ad6b4'",
        '',
        f"export const CLEAR_MARK_PATH = '{pen.getCommands()}'",
    ]
    OUT.write_text('\n'.join(lines) + '\n', encoding='utf-8')
    print(f'wrote {OUT.relative_to(REPO)}: advance {x}, line height {line_height:g}, baseline {baseline:g}')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit('usage: make-clear-mark.py <kalam-latin-700-normal.woff2>')
    main(sys.argv[1])
