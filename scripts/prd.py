"""Builds docs/DevSphere-PRD.docx and .pdf from docs/PRD.md. Needs LibreOffice and the IBM Plex Sans font.
Run: uv run --with python-docx scripts/prd.py"""
import re, subprocess
from pathlib import Path
from docx import Document
from docx.enum.text import WD_TAB_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

DOCS = Path(__file__).resolve().parent.parent / "docs"
FONT, INK, ACCENT, RULE = "IBM Plex Sans", RGBColor(0x28, 0x32, 0x5A), RGBColor(0xA8, 0x3A, 0x63), "C9CEDC"
WIDTHS = {"ID|": (1.2, 9.6, 1.9, 4.3), "||": (4, 13), "Goal|": (3.8, 6.2, 3.7, 3.3), "User|": (4, 6.5, 6.5), "Status|": (3, 14), "Section|": (3.3, 8.9, 4.8),
          "Area|": (3, 14), "Risk|": (5.3, 5.2, 6.5), "Stage|": (1.6, 10.4, 5), "No.|": (1.2, 12.3, 3.5), "Version|": (2, 4.2, 10.8)}

def el(parent, tag, **attrs):
    e = OxmlElement(f"w:{tag}")
    for k, v in attrs.items(): e.set(qn(f"w:{k}"), str(v))
    parent.append(e); return e

def style(name, size, color=None, bold=False, before=0, after=0, line=1.0, keep=False):
    s = doc.styles[name]; f, p = s.font, s.paragraph_format
    f.name, f.size, f.bold, f.italic = FONT, Pt(size), bold, False
    fonts = s.element.get_or_add_rPr().get_or_add_rFonts()
    for k in list(fonts.attrib): del fonts.attrib[k]
    for k in ("ascii", "hAnsi", "cs", "eastAsia"): fonts.set(qn(f"w:{k}"), FONT)
    if color is not None: f.color.rgb = color
    p.space_before, p.space_after, p.line_spacing, p.keep_with_next = Pt(before), Pt(after), line, keep

def write(p, text, bold=False, size=None, color=None):
    for part in re.split(r"(\*\*.+?\*\*|`.+?`)", text):
        if not part: continue
        r = p.add_run(part.strip("*`") if part[0] in "*`" else part); r.bold = bold or part.startswith("**") or None
        if size: r.font.size = Pt(size)
        if color is not None: r.font.color.rgb = color

def table(rows):
    head, widths = rows[0], WIDTHS["|".join(rows[0][:1]) + "|" if rows[0][0] else "||"]
    facts = not head[0]
    if facts: rows = rows[1:]
    t = doc.add_table(len(rows), len(widths)); t.autofit = False
    pr = t._tbl.tblPr; b = el(pr, "tblBorders"); m = el(pr, "tblCellMar")
    for side in ("top", "bottom", "insideH"): el(b, side, val="single", sz=4, color=RULE)
    for side, w in (("top", 50), ("left", 70), ("bottom", 50), ("right", 90)): el(m, side, w=w, type="dxa")
    for g, w in zip(t._tbl.tblGrid.findall(qn("w:gridCol")), widths): g.set(qn("w:w"), str(round(w * 567)))
    for i, row in enumerate(rows):
        trpr = t.rows[i]._tr.get_or_add_trPr(); el(trpr, "cantSplit")
        if i == 0 and not facts: el(trpr, "tblHeader")
        for j, text in enumerate(row):
            c = t.cell(i, j); c.width = Cm(widths[j]); p = c.paragraphs[0]; p.style = "Table"
            top = i == 0 and not facts
            if top: el(c._tc.get_or_add_tcPr(), "shd", val="clear", fill="EEF0F6")
            pending = j == len(row) - 1 and text.startswith(("Partial:", "Open:"))
            write(p, text, bold=top or j == 0 and (facts or bool(re.fullmatch(r"[A-Z]?[\d.]+", text))), color=INK if top or facts and j == 0 else ACCENT if pending else None)
            # short tables stay whole; long ones never strand the first or last two rows
            if i < len(rows) - 1 and (len(rows) <= 10 or i < 2 or i == len(rows) - 2): p.paragraph_format.keep_with_next = True
    doc.add_paragraph(style="Gap")

doc = Document(); sec = doc.sections[0]
sec.page_width, sec.page_height = Cm(21), Cm(29.7)
sec.left_margin = sec.right_margin = Cm(2); sec.top_margin, sec.bottom_margin = Cm(2.2), Cm(2)
for n in ("Table", "Gap"): doc.styles.add_style(n, 1)
style("Normal", 10, after=7, line=1.35); style("Table", 9, line=1.2); style("Gap", 5, after=4)
style("Title", 25, INK, True, after=12, line=1.1); style("Heading 1", 16, INK, True, 20, 6, keep=True); style("Heading 2", 11.5, INK, True, 12, 5, keep=True)
style("List Bullet", 10, after=3, line=1.35); style("List Number", 10, after=3, line=1.35); style("Footer", 8, RGBColor(0x55, 0x60, 0x8A))
for old in doc.styles["Title"].element.pPr.findall(qn("w:pBdr")): doc.styles["Title"].element.pPr.remove(old)

md = (DOCS / "PRD.md").read_text(); version = re.search(r"Document version \| ([\d.]+)", md)[1]
lines, i = md.splitlines(), 0
while i < len(lines):
    s = lines[i]; i += 1
    if s.startswith("|"):
        block = [s]
        while i < len(lines) and lines[i].startswith("|"): block.append(lines[i]); i += 1
        table([[c.strip() for c in r[1:-1].split("|")] for n, r in enumerate(block) if n != 1])
    elif s.startswith("# "): write(doc.add_paragraph(style="Title"), s[2:].replace(": ", "\n"))
    elif s.startswith("## "): write(doc.add_paragraph(style="Heading 1"), s[3:])
    elif s.startswith("### "): write(doc.add_paragraph(style="Heading 2"), s[4:])
    elif s.startswith("- "): write(doc.add_paragraph(style="List Bullet"), s[2:])
    elif re.match(r"\d+\. ", s): write(doc.add_paragraph(style="List Number"), s.split(". ", 1)[1])
    elif s:
        p = doc.add_paragraph(); write(p, s); p.paragraph_format.keep_with_next = s.endswith(":")

p = sec.footer.paragraphs[0]; doc.styles["Footer"].paragraph_format.tab_stops.clear_all(); p.paragraph_format.tab_stops.add_tab_stop(Cm(17), WD_TAB_ALIGNMENT.RIGHT)
p.add_run(f"DevSphere Website PRD, version {version}. For review\tPage ")
for name in ("PAGE", None, "NUMPAGES"):
    if name: el(p._p, "fldSimple", instr=name)
    else: p.add_run(" of ")
doc.core_properties.title, doc.core_properties.author = "DevSphere Website: Product Requirements Document", "DevSphere, RV University"
doc.save(DOCS / "DevSphere-PRD.docx")
subprocess.run(["soffice", "--headless", "--convert-to", "pdf", "--outdir", str(DOCS), str(DOCS / "DevSphere-PRD.docx")], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
