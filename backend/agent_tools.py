#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
ooChat 3.2 oo船 AI Agent 底层执行器
- pdf: 使用 ReportLab + macOS 系统中文字体生成苹果级排版精美中文 PDF
- zip: 将多个聊天附件或网盘文件安全打包为标准 ZIP 压缩包
"""

import json
import os
import re
import sys
import zipfile
from datetime import datetime
from xml.sax.saxutils import escape


def register_cn_font():
    from reportlab.pdfbase import pdfmetrics
    from reportlab.pdfbase.ttfonts import TTFont

    candidates = [
        ("/System/Library/Fonts/Hiragino Sans GB.ttc", 0),
        ("/System/Library/Fonts/STHeiti Medium.ttc", 0),
        ("/System/Library/Fonts/STHeiti Light.ttc", 0),
        ("/System/Library/Fonts/PingFang.ttc", 0),
        ("/System/Library/Fonts/Arial Unicode.ttf", None),
    ]
    for fpath, sub_idx in candidates:
        if os.path.exists(fpath):
            try:
                if sub_idx is not None:
                    pdfmetrics.registerFont(TTFont("CNSans", fpath, subfontIndex=sub_idx))
                else:
                    pdfmetrics.registerFont(TTFont("CNSans", fpath))
                return "CNSans"
            except Exception:
                continue
    return "Helvetica"


def md_inline_to_rl(text):
    """将简单 Markdown 行内语法（**加粗**、`行内代码`）安全转换为 ReportLab XML"""
    s = escape(str(text or ""))
    s = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", s)
    s = re.sub(r"`([^`]+)`", r'<font color="#0a66c2">[\1]</font>', s)
    return s


def build_pdf(payload):
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import ParagraphStyle
    from reportlab.lib.units import mm
    from reportlab.platypus import (
        SimpleDocTemplate,
        Paragraph,
        Spacer,
        Table,
        TableStyle,
        HRFlowable,
    )

    out_path = payload["output_path"]
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    font_name = register_cn_font()

    title = str(payload.get("title") or "oo船 AI 整理报告").strip()
    subtitle = str(payload.get("subtitle") or "").strip()
    summary = str(payload.get("summary") or "").strip()
    md_content = str(payload.get("markdown_content") or payload.get("content") or "").strip()
    author_line = str(payload.get("meta") or f"生成时间：{datetime.now().strftime('%Y-%m-%d %H:%M')} · 由 ooChat oo船 AI Agent 自动整理").strip()

    accent = colors.HexColor("#0A84FF")
    dark_ink = colors.HexColor("#111827")
    muted_ink = colors.HexColor("#4B5563")
    light_ink = colors.HexColor("#6B7280")
    soft_bg = colors.HexColor("#F0F7FF")
    border_col = colors.HexColor("#D1E4FF")
    stripe_bg = colors.HexColor("#F8FAFC")

    st_title = ParagraphStyle(
        "OoTitle", fontName=font_name, fontSize=20, leading=28,
        textColor=dark_ink, spaceAfter=4, wordWrap="CJK"
    )
    st_sub = ParagraphStyle(
        "OoSub", fontName=font_name, fontSize=11.5, leading=17,
        textColor=muted_ink, spaceAfter=6, wordWrap="CJK"
    )
    st_meta = ParagraphStyle(
        "OoMeta", fontName=font_name, fontSize=9, leading=13,
        textColor=light_ink, spaceAfter=12, wordWrap="CJK"
    )
    st_summary_title = ParagraphStyle(
        "OoSumTitle", fontName=font_name, fontSize=10.5, leading=15,
        textColor=accent, spaceAfter=4, wordWrap="CJK"
    )
    st_summary = ParagraphStyle(
        "OoSum", fontName=font_name, fontSize=10, leading=16,
        textColor=dark_ink, wordWrap="CJK"
    )
    st_h1 = ParagraphStyle(
        "OoH1", fontName=font_name, fontSize=14.5, leading=21,
        textColor=dark_ink, spaceBefore=14, spaceAfter=6, wordWrap="CJK"
    )
    st_h2 = ParagraphStyle(
        "OoH2", fontName=font_name, fontSize=12.2, leading=18,
        textColor=colors.HexColor("#1E3A8A"), spaceBefore=10, spaceAfter=4, wordWrap="CJK"
    )
    st_body = ParagraphStyle(
        "OoBody", fontName=font_name, fontSize=10.2, leading=16.5,
        textColor=dark_ink, spaceAfter=5, wordWrap="CJK"
    )
    st_bullet = ParagraphStyle(
        "OoBullet", fontName=font_name, fontSize=10.2, leading=16,
        textColor=dark_ink, leftIndent=14, firstLineIndent=-8, spaceAfter=3.5, wordWrap="CJK"
    )
    st_quote = ParagraphStyle(
        "OoQuote", fontName=font_name, fontSize=9.8, leading=15.5,
        textColor=muted_ink, leftIndent=12, spaceAfter=5, wordWrap="CJK"
    )
    st_cell = ParagraphStyle(
        "OoCell", fontName=font_name, fontSize=9, leading=13.5,
        textColor=dark_ink, wordWrap="CJK"
    )
    st_th = ParagraphStyle(
        "OoTh", fontName=font_name, fontSize=9.2, leading=13.5,
        textColor=colors.white, wordWrap="CJK"
    )

    doc = SimpleDocTemplate(
        out_path,
        pagesize=A4,
        leftMargin=20 * mm,
        rightMargin=20 * mm,
        topMargin=20 * mm,
        bottomMargin=18 * mm,
        title=title,
        author="ooChat AI Agent",
    )

    story = []
    # 顶部蓝色装饰线
    story.append(HRFlowable(width="100%", thickness=2.5, color=accent, spaceAfter=10))
    story.append(Paragraph(md_inline_to_rl(title), st_title))
    if subtitle:
        story.append(Paragraph(md_inline_to_rl(subtitle), st_sub))
    story.append(Paragraph(md_inline_to_rl(author_line), st_meta))

    # 摘要高亮卡片
    if summary:
        sum_box = Table(
            [[Paragraph("核心摘要", st_summary_title)], [Paragraph(md_inline_to_rl(summary), st_summary)]],
            colWidths=[170 * mm],
        )
        sum_box.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, -1), soft_bg),
            ("BOX", (0, 0), (-1, -1), 0.8, border_col),
            ("LINEBEFORE", (0, 0), (0, -1), 3.2, accent),
            ("LEFTPADDING", (0, 0), (-1, -1), 10),
            ("RIGHTPADDING", (0, 0), (-1, -1), 10),
            ("TOPPADDING", (0, 0), (0, 0), 8),
            ("BOTTOMPADDING", (0, -1), (-1, -1), 8),
        ]))
        story.append(sum_box)
        story.append(Spacer(1, 10))

    # 解析 Markdown 正文（标题、列表、引用、表格、段落）
    lines = md_content.splitlines()
    i = 0
    while i < len(lines):
        raw = lines[i].rstrip()
        stripped = raw.strip()
        if not stripped:
            story.append(Spacer(1, 4))
            i += 1
            continue

        # Markdown 表格块
        if stripped.startswith("|") and stripped.endswith("|"):
            tbl_rows = []
            while i < len(lines) and lines[i].strip().startswith("|") and lines[i].strip().endswith("|"):
                row_str = lines[i].strip()
                if not re.match(r"^\|[\s:\-|]+\|$", row_str):
                    cells = [c.strip() for c in row_str.strip("|").split("|")]
                    tbl_rows.append(cells)
                i += 1
            if tbl_rows:
                col_cnt = max(len(r) for r in tbl_rows)
                col_w = (170 * mm) / max(1, col_cnt)
                data = []
                for r_idx, r in enumerate(tbl_rows):
                    padded = r + [""] * (col_cnt - len(r))
                    st_use = st_th if r_idx == 0 else st_cell
                    data.append([Paragraph(md_inline_to_rl(c), st_use) for c in padded])
                t = Table(data, colWidths=[col_w] * col_cnt, repeatRows=1)
                t_style = [
                    ("BACKGROUND", (0, 0), (-1, 0), accent),
                    ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#E5E7EB")),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                    ("LEFTPADDING", (0, 0), (-1, -1), 6),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 6),
                    ("TOPPADDING", (0, 0), (-1, -1), 5),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                ]
                for r_idx in range(1, len(data)):
                    if r_idx % 2 == 0:
                        t_style.append(("BACKGROUND", (0, r_idx), (-1, r_idx), stripe_bg))
                t.setStyle(TableStyle(t_style))
                story.append(Spacer(1, 4))
                story.append(t)
                story.append(Spacer(1, 8))
            continue

        if stripped.startswith("### "):
            story.append(Paragraph(md_inline_to_rl(stripped[4:].strip()), st_h2))
        elif stripped.startswith("## "):
            story.append(Paragraph(md_inline_to_rl(stripped[3:].strip()), st_h1))
        elif stripped.startswith("# "):
            story.append(Paragraph(md_inline_to_rl(stripped[2:].strip()), st_h1))
        elif stripped.startswith("---"):
            story.append(HRFlowable(width="100%", thickness=0.6, color=colors.HexColor("#E5E7EB"), spaceBefore=6, spaceAfter=6))
        elif stripped.startswith("> "):
            story.append(Paragraph("▍ " + md_inline_to_rl(stripped[2:].strip()), st_quote))
        elif re.match(r"^[-*•]\s+", stripped):
            item_txt = re.sub(r"^[-*•]\s+", "", stripped)
            story.append(Paragraph("• " + md_inline_to_rl(item_txt), st_bullet))
        elif re.match(r"^\d+[\.、]\s*", stripped):
            story.append(Paragraph(md_inline_to_rl(stripped), st_bullet))
        else:
            story.append(Paragraph(md_inline_to_rl(stripped), st_body))
        i += 1

    def draw_footer(canvas, doc_obj):
        canvas.saveState()
        canvas.setFont(font_name, 8.5)
        canvas.setFillColor(light_ink)
        canvas.drawString(20 * mm, 11 * mm, "ooChat · oo船 AI Agent 智能整理")
        canvas.drawRightString(A4[0] - 20 * mm, 11 * mm, f"第 {canvas.getPageNumber()} 页")
        canvas.restoreState()

    doc.build(story, onFirstPage=draw_footer, onLaterPages=draw_footer)

    page_count = 1
    try:
        import fitz
        d = fitz.open(out_path)
        page_count = d.page_count
        d.close()
    except Exception:
        pass

    return {
        "success": True,
        "output_path": out_path,
        "file_size": os.path.getsize(out_path),
        "page_count": page_count,
    }


def build_zip(payload):
    out_path = payload["output_path"]
    files = payload.get("files") or []
    os.makedirs(os.path.dirname(out_path), exist_ok=True)

    included = []
    used_names = set()
    with zipfile.ZipFile(out_path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        for item in files:
            abs_p = item.get("abs_path") or ""
            if not abs_p or not os.path.isfile(abs_p):
                continue
            arc = os.path.basename(str(item.get("arcname") or os.path.basename(abs_p))).strip()
            if not arc:
                arc = os.path.basename(abs_p)
            base, ext = os.path.splitext(arc)
            cand = arc
            idx = 1
            while cand.lower() in used_names:
                cand = f"{base}_{idx}{ext}"
                idx += 1
            used_names.add(cand.lower())
            zf.write(abs_p, arcname=cand)
            included.append({"name": cand, "size": os.path.getsize(abs_p)})

    if not included:
        try:
            os.remove(out_path)
        except Exception:
            pass
        return {"success": False, "error": "没有找到可打包的有效源文件"}

    return {
        "success": True,
        "output_path": out_path,
        "file_size": os.path.getsize(out_path),
        "count": len(included),
        "included": included,
    }


if __name__ == "__main__":
    try:
        mode = sys.argv[1]
        raw_input = sys.stdin.read()
        data = json.loads(raw_input)
        if mode == "pdf":
            res = build_pdf(data)
        elif mode == "zip":
            res = build_zip(data)
        else:
            res = {"success": False, "error": f"未知模式: {mode}"}
        print(json.dumps(res, ensure_ascii=False))
    except Exception as exc:
        print(json.dumps({"success": False, "error": str(exc)}, ensure_ascii=False))
        sys.exit(1)
