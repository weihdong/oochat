#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
ooChat 3.2 第一梯队 PDF 极速渲染与检索核心引擎（基于 PyMuPDF / fitz）
支持：
  1. meta   : 毫秒级解析总页数、真实书签目录 TOC、每页精确宽高比，并同步预热首页高清图与首批缩略图
  2. page   : 单页高清/超清 JPEG 极速渲染（20~40ms）
  3. thumb  : 左侧快捷预览栏极轻缩略图（~8KB/页）
  4. search : 全文档瞬时关键词搜索并返回页码与上下文摘录
  5. warmup : 后台静默批量预渲染指定页范围的高清图与缩略图
"""

import json
import os
import sys
import fitz  # PyMuPDF


def render_page_to_jpg(doc, page_index, out_path, dpi=155, quality=85, target_width=0):
    if os.path.exists(out_path) and os.path.getsize(out_path) > 200:
        return True
    page = doc.load_page(page_index)
    if target_width > 0:
        rect = page.rect
        w = max(1.0, rect.width)
        scale = target_width / w
        mat = fitz.Matrix(scale, scale)
    else:
        scale = dpi / 72.0
        mat = fitz.Matrix(scale, scale)
    pix = page.get_pixmap(matrix=mat, alpha=False)
    tmp_path = f"{out_path}.tmp.{os.getpid()}"
    pix.save(tmp_path, output="jpeg", jpg_quality=quality)
    os.replace(tmp_path, out_path)
    return True


def cmd_meta(pdf_path, cache_dir, doc_key):
    doc = fitz.open(pdf_path)
    page_count = doc.page_count
    meta_title = (doc.metadata or {}).get("title") or ""

    # 提取原生书签目录（TOC）
    raw_toc = doc.get_toc(simple=True) or []
    toc = []
    for item in raw_toc[:300]:
        if len(item) >= 3:
            lvl, title, pno = item[0], str(item[1] or "").strip(), int(item[2] or 1)
            if title:
                toc.append({
                    "level": max(1, min(4, int(lvl))),
                    "title": title[:120],
                    "page": max(1, min(page_count, pno))
                })

    # 计算每页精确宽高比（h/w），防止前端滚动跳动
    aspects = []
    for i in range(page_count):
        r = doc.load_page(i).rect
        w = max(1.0, float(r.width))
        h = max(1.0, float(r.height))
        aspects.append(round(h / w, 3))

    # 同步极速预热第 1 页高清图 + 前 4 页缩略图，让打开 PDF 真正做到 0ms 秒开
    os.makedirs(cache_dir, exist_ok=True)
    if page_count >= 1:
        p1_hd = os.path.join(cache_dir, f"{doc_key}_p1_hd.jpg")
        try:
            render_page_to_jpg(doc, 0, p1_hd, dpi=155, quality=85)
        except Exception:
            pass
    for i in range(min(4, page_count)):
        t_path = os.path.join(cache_dir, f"{doc_key}_t{i + 1}.jpg")
        try:
            render_page_to_jpg(doc, i, t_path, quality=72, target_width=220)
        except Exception:
            pass

    doc.close()
    print(json.dumps({
        "success": True,
        "pageCount": page_count,
        "title": meta_title,
        "toc": toc,
        "aspects": aspects
    }, ensure_ascii=False))


def cmd_page(pdf_path, out_path, page_num, dpi=155):
    doc = fitz.open(pdf_path)
    idx = max(0, min(doc.page_count - 1, page_num - 1))
    q = 88 if dpi >= 200 else 85
    render_page_to_jpg(doc, idx, out_path, dpi=dpi, quality=q)
    doc.close()
    print(json.dumps({"success": True}))


def cmd_thumb(pdf_path, out_path, page_num):
    doc = fitz.open(pdf_path)
    idx = max(0, min(doc.page_count - 1, page_num - 1))
    render_page_to_jpg(doc, idx, out_path, quality=72, target_width=220)
    doc.close()
    print(json.dumps({"success": True}))


def cmd_warmup(pdf_path, cache_dir, doc_key, hd_end=5, thumb_end=18):
    doc = fitz.open(pdf_path)
    os.makedirs(cache_dir, exist_ok=True)
    n = doc.page_count
    for i in range(min(hd_end, n)):
        p_path = os.path.join(cache_dir, f"{doc_key}_p{i + 1}_hd.jpg")
        try:
            render_page_to_jpg(doc, i, p_path, dpi=155, quality=85)
        except Exception:
            pass
    for i in range(min(thumb_end, n)):
        t_path = os.path.join(cache_dir, f"{doc_key}_t{i + 1}.jpg")
        try:
            render_page_to_jpg(doc, i, t_path, quality=72, target_width=220)
        except Exception:
            pass
    doc.close()
    print(json.dumps({"success": True}))


def cmd_search(pdf_path, query, max_hits=60):
    q = (query or "").strip()
    if not q:
        print(json.dumps({"success": True, "hits": []}, ensure_ascii=False))
        return
    q_low = q.lower()
    doc = fitz.open(pdf_path)
    hits = []
    for i in range(doc.page_count):
        if len(hits) >= max_hits:
            break
        text = doc.load_page(i).get_text("text") or ""
        if not text:
            continue
        clean = " ".join(text.split())
        low = clean.lower()
        pos = low.find(q_low)
        if pos != -1:
            count = low.count(q_low)
            start = max(0, pos - 28)
            end = min(len(clean), pos + len(q) + 46)
            snippet = ("…" if start > 0 else "") + clean[start:end] + ("…" if end < len(clean) else "")
            hits.append({
                "page": i + 1,
                "count": count,
                "snippet": snippet
            })
    doc.close()
    print(json.dumps({"success": True, "hits": hits}, ensure_ascii=False))


if __name__ == "__main__":
    try:
        if len(sys.argv) < 3:
            raise ValueError("缺少参数")
        mode = sys.argv[1]
        if mode == "meta":
            cmd_meta(sys.argv[2], sys.argv[3], sys.argv[4])
        elif mode == "page":
            dpi = int(sys.argv[5]) if len(sys.argv) > 5 else 155
            cmd_page(sys.argv[2], sys.argv[3], int(sys.argv[4]), dpi=dpi)
        elif mode == "thumb":
            cmd_thumb(sys.argv[2], sys.argv[3], int(sys.argv[4]))
        elif mode == "warmup":
            hd_end = int(sys.argv[5]) if len(sys.argv) > 5 else 5
            thumb_end = int(sys.argv[6]) if len(sys.argv) > 6 else 18
            cmd_warmup(sys.argv[2], sys.argv[3], sys.argv[4], hd_end=hd_end, thumb_end=thumb_end)
        elif mode == "search":
            cmd_search(sys.argv[2], sys.argv[3])
        else:
            raise ValueError(f"未知模式: {mode}")
    except Exception as exc:
        print(json.dumps({"success": False, "error": str(exc)}, ensure_ascii=False))
        sys.exit(1)
