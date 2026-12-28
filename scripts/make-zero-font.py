#!/usr/bin/env python3
"""Gera app/fonts/zero-*.woff2: o zero da Atkinson Hyperlegible Next sem o traço.

A fonte só traz zero cortado, e "500 mg" parecia riscado. O contorno de fora é o do próprio
zero; o miolo é o da letra O ajustado à mesma caixa. Licença em app/fonts/OFL.txt.

Uso: pip install fonttools brotli && python3 scripts/make-zero-font.py
"""
from pathlib import Path

from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "node_modules/@fontsource-variable/atkinson-hyperlegible-next/files" \
    / "atkinson-hyperlegible-next-latin-wght-normal.woff2"
FAMILY = "Medical Notes Zero"


def contours(font, name):
    glyphs = font.getGlyphSet()
    pen = DecomposingRecordingPen(glyphs)
    glyphs[name].draw(pen)
    result, current = [], []
    for op in pen.value:
        current.append(op)
        if op[0] in ("closePath", "endPath"):
            result.append(current)
            current = []
    return result


def box(contour_list):
    points = [p for contour in contour_list for _, args in contour for p in args if p]
    xs, ys = [x for x, _ in points], [y for _, y in points]
    return min(xs), min(ys), max(xs), max(ys)


def area(contour):
    left, bottom, right, top = box([contour])
    return (right - left) * (top - bottom)


def draw(contour, pen):
    for op, args in contour:
        getattr(pen, op)(*args)


for weight in (400, 600, 700):
    font = instantiateVariableFont(TTFont(SOURCE), {"wght": weight})

    zero = sorted(contours(font, "zero"), key=area, reverse=True)
    outer, halves = zero[0], zero[1:]
    assert len(halves) == 2, "o zero mudou de desenho: confira antes de gerar"
    inner = min(contours(font, "O"), key=area)

    hl, hb, hr, ht = box(halves)
    il, ib, ir, it = box([inner])
    sx, sy = (hr - hl) / (ir - il), (ht - hb) / (it - ib)

    pen = TTGlyphPen(None)
    draw(outer, pen)
    draw(inner, TransformPen(pen, (sx, 0, 0, sy, hl - il * sx, hb - ib * sy)))
    font["glyf"]["zero"] = pen.glyph()
    font["glyf"]["zero"].recalcBounds(font["glyf"])

    options = Options(layout_features=["tnum"], name_IDs=[0, 13, 14], notdef_outline=False)
    subsetter = Subsetter(options)
    subsetter.populate(unicodes=[0x30])
    subsetter.subset(font)
    for name_id, value in ((1, FAMILY), (2, "Regular"), (4, f"{FAMILY} {weight}"), (6, f"MedicalNotesZero-{weight}")):
        font["name"].setName(value, name_id, 3, 1, 0x409)

    font.flavor = "woff2"
    target = ROOT / "app/fonts" / f"zero-{weight}.woff2"
    font.save(target)
    print(target.name, target.stat().st_size, "bytes")
