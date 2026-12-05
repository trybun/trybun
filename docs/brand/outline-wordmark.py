"""Converts the wordmark of a logo SVG into outlines (one path), for places without web fonts.

A one-time brand procedure (docs/brand/README.md, "Outlined logo"), not part of the build. It reads
the single <text> of the source SVG (text, x, y, font-size, font-weight, letter-spacing, fill),
instances the variable Manrope of @fontsource-variable/manrope at that weight, shapes the text with
HarfBuzz (kerning on; optional ligatures off, as CSS Text 3 asks when letter-spacing is not zero)
and replaces the <text> with one <path>. Everything else of the source is kept as it is.

Usage: python3 outline-wordmark.py <font.woff2> <source.svg> <output.svg>
"""

import io
import re
import sys

import uharfbuzz as hb
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

TEXT = re.compile(r"<text\b([^>]*)>([^<]*)</text>")
ATTRIBUTE = re.compile(r'([a-z-]+)="([^"]*)"')
# Optional ligatures (CSS Text 3, 7.2: not applied when letter-spacing is not zero).
OPTIONAL_LIGATURES = {"liga": False, "clig": False, "dlig": False, "hlig": False}


def number(value):
    """A coordinate with at most two decimals and no trailing zeros."""
    text = f"{value:.2f}".rstrip("0").rstrip(".")
    return "0" if text == "-0" else text


def outline(font_path, source):
    """The source SVG with its single <text> replaced by the outlines of its glyphs."""
    texts = TEXT.findall(source)
    if len(texts) != 1:
        raise SystemExit(f"expected exactly one <text> in the source, found {len(texts)}")
    attributes = dict(ATTRIBUTE.findall(texts[0][0]))
    content = texts[0][1]
    x = float(attributes["x"])
    y = float(attributes["y"])
    size = float(attributes["font-size"])
    weight = float(attributes["font-weight"])
    spacing = float(attributes.get("letter-spacing", "0"))
    fill = attributes["fill"]

    font = instancer.instantiateVariableFont(TTFont(font_path), {"wght": weight})
    font.flavor = None
    data = io.BytesIO()
    font.save(data)
    scale = size / font["head"].unitsPerEm

    buffer = hb.Buffer()
    buffer.add_str(content)
    buffer.guess_segment_properties()
    hb.shape(hb.Font(hb.Face(data.getvalue())), buffer, {"kern": True, **OPTIONAL_LIGATURES})

    glyphs = font.getGlyphSet()
    order = font.getGlyphOrder()
    pen_x = x
    commands = []
    for info, position in zip(buffer.glyph_infos, buffer.glyph_positions):
        pen = SVGPathPen(glyphs, ntos=number)
        origin_x = pen_x + position.x_offset * scale
        origin_y = y - position.y_offset * scale
        glyphs[order[info.codepoint]].draw(
            TransformPen(pen, (scale, 0, 0, -scale, origin_x, origin_y))
        )
        commands.append(pen.getCommands())
        pen_x += position.x_advance * scale + spacing
    path = f'<path fill="{fill}" d="{" ".join(commands)}"/>'
    return TEXT.sub(lambda _: path, source, count=1)


def main():
    if len(sys.argv) != 4:
        raise SystemExit(__doc__)
    font_path, source_path, output_path = sys.argv[1:]
    with open(source_path, encoding="utf-8") as file:
        source = file.read()
    with open(output_path, "w", encoding="utf-8") as file:
        file.write(outline(font_path, source))


if __name__ == "__main__":
    main()
