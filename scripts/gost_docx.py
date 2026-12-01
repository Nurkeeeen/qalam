"""Сборка отчёта .docx по оформлению курса (раздел 7 CLAUDE.md) из Markdown-источника.

Поддерживается подмножество Markdown:
  # / ## / ###      — заголовки (H1 = раздел, с новой страницы не начинается)
  абзацы           — Times New Roman 14, 1.5, по ширине, отступ 1.25 см
  - / * / 1.       — списки
  | a | b |        — таблицы (первая строка — шапка); подпись: строка «Таблица N – ...» перед таблицей
  ![Рисунок N – подпись](путь.png) — рисунок с подписью под ним
  > текст          — примечание (курсив)
  **жирный**, `код`, [текст](url) → «текст (url)»

Использование:
  python scripts/gost_docx.py <источник.md> <выход.docx> --lab 1 --topic "Тема"
"""
from __future__ import annotations

import argparse
import re
from pathlib import Path

from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt

FONT = "Times New Roman"

TITLE_LINES = [
    "Министерство науки и высшего образования Республики Казахстан",
    "Евразийский национальный университет им. Л.Н. Гумилёва",
    "Факультет информационных технологий",
    "Кафедра [ЗАПОЛНИТЬ: кафедра]",
]


def _set_font(run, size=14, bold=None, italic=None):
    run.font.name = FONT
    run.font.size = Pt(size)
    rpr = run._element.get_or_add_rPr()
    rfonts = rpr.find(qn("w:rFonts"))
    if rfonts is None:
        rfonts = OxmlElement("w:rFonts")
        rpr.append(rfonts)
    for attr in ("w:ascii", "w:hAnsi", "w:cs", "w:eastAsia"):
        rfonts.set(qn(attr), FONT)
    if bold is not None:
        run.bold = bold
    if italic is not None:
        run.italic = italic


def _setup_styles(doc: Document):
    st = doc.styles["Normal"]
    st.font.name = FONT
    st.font.size = Pt(14)
    st.element.rPr.rFonts.set(qn("w:eastAsia"), FONT)
    pf = st.paragraph_format
    pf.line_spacing = 1.5
    pf.space_after = Pt(0)
    pf.space_before = Pt(0)
    for name, size in (("Heading 1", 16), ("Heading 2", 14), ("Heading 3", 14)):
        h = doc.styles[name]
        h.font.name = FONT
        h.font.size = Pt(size)
        h.font.bold = True
        h.font.color.rgb = None
        h.element.rPr.rFonts.set(qn("w:eastAsia"), FONT)
        rfonts = h.element.rPr.rFonts
        rfonts.set(qn("w:ascii"), FONT)
        rfonts.set(qn("w:hAnsi"), FONT)
        h.paragraph_format.space_before = Pt(12)
        h.paragraph_format.space_after = Pt(6)
        h.paragraph_format.line_spacing = 1.5
        h.paragraph_format.first_line_indent = Cm(1.25)
        h.paragraph_format.keep_with_next = True


def _setup_page(section):
    section.page_height = Cm(29.7)
    section.page_width = Cm(21.0)
    section.left_margin = Cm(3.0)
    section.right_margin = Cm(1.5)
    section.top_margin = Cm(2.0)
    section.bottom_margin = Cm(2.0)


def _add_page_number(section):
    section.different_first_page_header_footer = True
    p = section.footer.paragraphs[0]
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run()
    for tag, text in (("begin", None), (None, "PAGE"), ("end", None)):
        if tag:
            el = OxmlElement("w:fldChar")
            el.set(qn("w:fldCharType"), tag)
        else:
            el = OxmlElement("w:instrText")
            el.set(qn("xml:space"), "preserve")
            el.text = text
        run._r.append(el)
    _set_font(run, 12)


INLINE = re.compile(r"(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))")


def _add_inline(p, text, size=14, italic=False, bold=False):
    for part in INLINE.split(text):
        if not part:
            continue
        if part.startswith("**") and part.endswith("**"):
            _set_font(p.add_run(part[2:-2]), size, bold=True, italic=italic)
        elif part.startswith("`") and part.endswith("`"):
            r = p.add_run(part[1:-1])
            _set_font(r, size, italic=italic, bold=bold)
            r.font.name = "Courier New"
        elif (m := re.fullmatch(r"\[([^\]]+)\]\(([^)]+)\)", part)):
            label, url = m.group(1), m.group(2)
            shown = label if not url.startswith("http") or label == url else f"{label} ({url})"
            _set_font(p.add_run(shown), size, italic=italic, bold=bold)
        else:
            _set_font(p.add_run(part), size, italic=italic, bold=bold)


def _body_par(doc, text, indent=True, align=WD_ALIGN_PARAGRAPH.JUSTIFY, italic=False):
    p = doc.add_paragraph()
    p.alignment = align
    p.paragraph_format.first_line_indent = Cm(1.25) if indent else Cm(0)
    _add_inline(p, text, italic=italic)
    return p


def _caption(doc, text, align=WD_ALIGN_PARAGRAPH.LEFT):
    p = doc.add_paragraph()
    p.alignment = align
    p.paragraph_format.first_line_indent = Cm(0)
    p.paragraph_format.keep_with_next = align == WD_ALIGN_PARAGRAPH.LEFT
    _add_inline(p, text)
    return p


def _table(doc, rows):
    ncols = max(len(r) for r in rows)
    t = doc.add_table(rows=len(rows), cols=ncols)
    t.style = "Table Grid"
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    t.autofit = False
    # минимум колонки = самое длинное слово (≈0.21 см на символ при 11 pt, URL ограничен),
    # остаток ширины делится пропорционально средней длине текста в колонке
    total_w = 16.5
    mins, avgs = [], []
    for j in range(ncols):
        col = [r[j] if j < len(r) else "" for r in rows]
        longest_word = max((len(w) for c in col for w in c.split()), default=1)
        mins.append(min(longest_word, 18) * 0.23 + 0.5)
        avgs.append(max(sum(len(c) for c in col) / len(col), 1))
    if sum(mins) > total_w:
        mins = [m * total_w / sum(mins) for m in mins]
    rest = total_w - sum(mins)
    widths = [Cm(m + rest * a / sum(avgs)) for m, a in zip(mins, avgs)]
    layout = OxmlElement("w:tblLayout")
    layout.set(qn("w:type"), "fixed")
    tblpr = t._tbl.tblPr
    anchor = tblpr.find(qn("w:tblLook"))
    if anchor is not None:
        anchor.addprevious(layout)
    else:
        tblpr.append(layout)
    for j, gc in enumerate(t._tbl.tblGrid.findall(qn("w:gridCol"))):
        gc.set(qn("w:w"), str(int(widths[j].twips)))
    for i, r in enumerate(rows):
        for j in range(ncols):
            t.cell(i, j).width = widths[j]
    for i, r in enumerate(rows):
        for j in range(ncols):
            cell = t.cell(i, j)
            cell.text = ""
            p = cell.paragraphs[0]
            p.paragraph_format.first_line_indent = Cm(0)
            p.paragraph_format.line_spacing = 1.0
            p.alignment = WD_ALIGN_PARAGRAPH.LEFT
            _add_inline(p, r[j] if j < len(r) else "", size=11, bold=(i == 0))
    doc.add_paragraph()


def _split_row(line):
    line = line.strip().strip("|")
    return [c.strip() for c in re.split(r"(?<!\\)\|", line)]


def title_page(doc, lab: int, topic: str):
    for line in TITLE_LINES:
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        _set_font(p.add_run(line), 14)
    for _ in range(6):
        doc.add_paragraph()
    for text, bold in ((f"ЛАБОРАТОРНАЯ РАБОТА № {lab}", True), (topic, False),
                       ("Дисциплина: «Управление ИТ-проектами»", False)):
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        _set_font(p.add_run(text), 16 if bold else 14, bold=bold)
    for _ in range(5):
        doc.add_paragraph()
    for text in ("Выполнили: Зият Нұркен Еркінұлы,",
                 "Бекмағанбет Әлібек, группа АЖ-43",
                 "Проверил(а): [ЗАПОЛНИТЬ: ФИО преподавателя]"):
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
        _set_font(p.add_run(text), 14)
    for _ in range(5):
        doc.add_paragraph()
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    _set_font(p.add_run("Астана, 2026"), 14)
    p.add_run().add_break(WD_BREAK.PAGE)


def render_markdown(doc, md: str, base: Path):
    lines = md.splitlines()
    i = 0
    while i < len(lines):
        line = lines[i]
        s = line.strip()
        if not s or s == "---":
            i += 1
            continue
        if s.startswith("#"):
            level = len(s) - len(s.lstrip("#"))
            h = doc.add_heading(level=min(level, 3))
            _add_inline(h, s[level:].strip(), size=16 if level == 1 else 14, bold=True)
            i += 1
            continue
        if s.startswith("|"):
            block = []
            while i < len(lines) and lines[i].strip().startswith("|"):
                row = _split_row(lines[i])
                if not all(re.fullmatch(r":?-{2,}:?", c) for c in row if c):
                    block.append(row)
                i += 1
            _table(doc, block)
            continue
        m = re.match(r"!\[([^\]]*)\]\(([^)]+)\)", s)
        if m:
            p = doc.add_paragraph()
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            p.paragraph_format.first_line_indent = Cm(0)
            img_path = base / m.group(2)
            from PIL import Image as _PIL

            with _PIL.open(img_path) as im:
                ratio = im.height / im.width
            # по ширине 15,5 см, но не выше 22 см (чтобы рисунок помещался на страницу А4)
            size = {"height": Cm(22)} if ratio * 15.5 > 22 else {"width": Cm(15.5)}
            p.add_run().add_picture(str(img_path), **size)
            _caption(doc, m.group(1), align=WD_ALIGN_PARAGRAPH.CENTER)
            i += 1
            continue
        if re.match(r"^(Таблица|Table)\s+\d+", s):
            _caption(doc, s)
            i += 1
            continue
        if s.startswith(">"):
            _body_par(doc, s.lstrip("> ").strip(), italic=True)
            i += 1
            continue
        m = re.match(r"^([-*]|\d+\.)\s+(.*)", s)
        if m:
            marker = "–" if m.group(1) in "-*" else m.group(1)
            _body_par(doc, f"{marker} {m.group(2)}")
            i += 1
            continue
        # обычный абзац: склеиваем подряд идущие строки
        buf = [s]
        i += 1
        while i < len(lines) and lines[i].strip() and not re.match(r"^(#|\||!\[|>|[-*]\s|\d+\.\s)", lines[i].strip()):
            buf.append(lines[i].strip())
            i += 1
        _body_par(doc, " ".join(buf))


def build(src: Path, out: Path, lab: int, topic: str):
    doc = Document()
    _setup_styles(doc)
    sec = doc.sections[0]
    _setup_page(sec)
    _add_page_number(sec)
    title_page(doc, lab, topic)
    render_markdown(doc, src.read_text(encoding="utf-8"), src.parent)
    doc.save(out)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("src")
    ap.add_argument("out")
    ap.add_argument("--lab", type=int, required=True)
    ap.add_argument("--topic", required=True)
    a = ap.parse_args()
    build(Path(a.src), Path(a.out), a.lab, a.topic)
    print("Сохранено:", a.out)
