"""Fast targeted enrichment for Ontario Secondary Math (11-12), Science (9-12), and English (9-12).
Fixes two-column code formatting like `1.1read`, `2.5 solve`, `c1. analyse`, `B2.2 classify`
without re-parsing the 594-page Elementary Math PDF.
"""
from __future__ import annotations

import json
import os
import re
import pdfplumber
from typing import Any

from common import (
    GENERATED_DIR,
    clean_text,
    make_node,
    pdf_path,
    truncate,
    write_profile,
)

SOURCE_URL = "https://www.dcp.edu.gov.on.ca/en/curriculum"

ON_STREAM_MAP = {
    "W": "destreamed",
    "D": "academic",
    "P": "applied",
    "U": "university",
    "M": "university_college",
    "C": "college",
    "E": "workplace",
    "O": "open",
}


def grade_from_course_code(code: str) -> int:
    return 8 + int(code[3]) if len(code) >= 5 and code[3] in "1234" else 10


def subject_from_course_code(code: str, default: str) -> str:
    if code.startswith("MCV"):
        return "CALC"
    if code.startswith("MDM"):
        return "STAT"
    if code.startswith("SBI"):
        return "BIO"
    if code.startswith("SCH"):
        return "CHEM"
    if code.startswith("SPH"):
        return "PHY"
    if code.startswith(("SES", "SVN")):
        return "EASC"
    if code.startswith("ENG"):
        return "ENG"
    return default


def fix_glued_code(text: str) -> str:
    return clean_text(re.sub(r"^(\d\.\d{1,2}|[A-Fa-f]\d\.\d{1,2})([A-Za-z])", r"\1 \2", text))


def extract_ontario_course_slices(
    filename: str,
    courses: list[tuple[str, str]],
) -> dict[str, str]:
    """Reads PDF once and splits text by Ontario course code occurrence."""
    path = pdf_path(filename)
    print(f"  -> reading {filename}...", flush=True)
    with pdfplumber.open(path) as pdf:
        pages_text = [p.extract_text() or "" for p in pdf.pages]
    full_text = "\n".join(pages_text)

    # Locate the first substantive course-header page (skip TOC/prereq mentions in first 25% if multiple)
    positions: list[tuple[int, str]] = []
    min_offset = int(len(full_text) * 0.12)
    for code, _ in courses:
        matches = list(re.finditer(rf"\({re.escape(code)}\)|\b{re.escape(code)}\b", full_text))
        chosen = None
        for m in matches:
            if m.start() >= min_offset:
                chosen = m.start()
                break
        if chosen is None and matches:
            chosen = matches[-1].start()
        if chosen is not None:
            positions.append((chosen, code))
    positions.sort()

    slices: dict[str, str] = {}
    for i, (pos, code) in enumerate(positions):
        end = positions[i + 1][0] if i + 1 < len(positions) else len(full_text)
        slices[code] = full_text[pos : min(end, pos + 50000)]
    return slices


def extract_expectations_from_slice(
    slice_text: str,
    *,
    mode: str,
    max_per_strand: int = 16,
) -> list[tuple[str, str, str]]:
    """Returns list of (strand_key, exp_code, exp_text)."""
    results: list[tuple[str, str, str]] = []
    seen: set[str] = set()

    if mode == "lettered":
        # e.g. B2.2 classify, and draw biological diagrams...
        for m in re.finditer(
            r"(?im)(?:^|\s)([A-F]\d\.\d{1,2})\s*\.?\s*([a-zA-Z][^\n]{18,200})",
            slice_text,
        ):
            code = m.group(1).upper()
            if code in seen:
                continue
            body = clean_text(m.group(2))
            if any(skip in body.lower() for skip in ("teacher prompt", "sample issue", "sample question", "curriculum expectations")):
                continue
            strand = code[0]
            count_in_strand = sum(1 for s, _, _ in results if s == strand)
            if count_in_strand >= max_per_strand:
                continue
            seen.add(code)
            results.append((strand, code, truncate(body, 300)))
    elif mode == "numeric_eng":
        strand_names = [
            ("OC", r"ORAL COMMUNICATION"),
            ("RL", r"READING AND LITERATURE STUDIES"),
            ("W", r"WRITING"),
            ("MS", r"MEDIA STUDIES"),
        ]
        hits: list[tuple[int, str]] = []
        for skey, pat in strand_names:
            for m in re.finditer(rf"(?m)^.*{pat}.*$", slice_text):
                hits.append((m.start(), skey))
        hits.sort()
        if not hits:
            hits = [(0, "RL")]
        for i, (start, skey) in enumerate(hits):
            end = hits[i + 1][0] if i + 1 < len(hits) else len(slice_text)
            seg = slice_text[start:end]
            for m in re.finditer(
                r"(?m)(?:^|\s)(\d\.\d{1,2})([A-Za-z][^\n]{18,200})",
                seg,
            ):
                ecode = f"{skey}.{m.group(1)}"
                if ecode in seen:
                    continue
                body = clean_text(m.group(2))
                if any(skip in body.lower() for skip in ("teacher prompt", "sample", "by the end of")):
                    continue
                count_in_strand = sum(1 for s, _, _ in results if s == skey)
                if count_in_strand >= max_per_strand:
                    continue
                seen.add(ecode)
                results.append((skey, ecode, truncate(body, 300)))
    elif mode == "numeric_math":
        # Detect uppercase strand headers like "A. EXPONENTIAL FUNCTIONS" or "B. ..."
        strand_hits = list(re.finditer(r"(?m)^([A-D])\.\s+([A-Z][A-Z\s&,–\-]{5,60})$", slice_text))
        if not strand_hits:
            strand_hits = []
        if strand_hits:
            for i, sm in enumerate(strand_hits[:5]):
                skey = sm.group(1)
                start = sm.end()
                end = strand_hits[i + 1].start() if i + 1 < len(strand_hits) else len(slice_text)
                seg = slice_text[start:end]
                for m in re.finditer(
                    r"(?m)(?:^|\s)(\d\.\d{1,2})\s*([A-Za-z][^\n]{18,200})",
                    seg,
                ):
                    ecode = f"{skey}.{m.group(1)}"
                    if ecode in seen:
                        continue
                    body = clean_text(m.group(2))
                    if any(skip in body.lower() for skip in ("teacher prompt", "sample problem", "by the end of", "ministry of education")):
                        continue
                    count_in_strand = sum(1 for s, _, _ in results if s == skey)
                    if count_in_strand >= max_per_strand:
                        continue
                    seen.add(ecode)
                    results.append((skey, ecode, truncate(body, 300)))
        else:
            for m in re.finditer(
                r"(?m)(?:^|\s)(\d\.\d{1,2})\s*([A-Za-z][^\n]{18,200})",
                slice_text,
            ):
                ecode = f"A.{m.group(1)}"
                if ecode in seen or len(results) >= 24:
                    continue
                body = clean_text(m.group(2))
                if any(skip in body.lower() for skip in ("teacher prompt", "sample problem", "by the end of")):
                    continue
                seen.add(ecode)
                results.append(("A", ecode, truncate(body, 300)))

    return results


def rebuild_ontario_english() -> None:
    profile: dict[str, Any] = {
        "shortCode": "CA-ON-ENG",
        "name": "Ontario English Curriculum (Years 9–12)",
        "countryCode": "CA",
        "jurisdictionCode": "CA-ON",
        "authority": "Ontario Ministry of Education",
        "description": "Ontario Grades 9–12 English curriculum (2007 revised): Oral Communication, Reading and Literature Studies, Writing, and Media Studies.",
        "version": "2007 Revised",
        "sourceUrl": SOURCE_URL,
        "nodes": [],
    }
    nodes = profile["nodes"]
    strand_titles = {
        "OC": "Oral Communication",
        "RL": "Reading and Literature Studies",
        "W": "Writing",
        "MS": "Media Studies",
    }
    emitted_grades: set[int] = set()
    for fn, courses in [
        ("english910currb.pdf", [
            ("ENG1D", "English, Grade 9 Academic"),
            ("ENG1P", "English, Grade 9 Applied"),
            ("ENG2D", "English, Grade 10 Academic"),
            ("ENG2P", "English, Grade 10 Applied"),
        ]),
        ("english1112currb.pdf", [
            ("ENG3U", "English, Grade 11 University"),
            ("ENG3C", "English, Grade 11 College"),
            ("ENG4U", "English, Grade 12 University"),
            ("ENG4C", "English, Grade 12 College"),
        ]),
    ]:
        slices = extract_ontario_course_slices(fn, courses)
        for ccode, cname in courses:
            g = grade_from_course_code(ccode)
            stream = ON_STREAM_MAP.get(ccode[-1])
            g_node = f"CA-ON-ENG-Y{g}"
            if g not in emitted_grades:
                emitted_grades.add(g)
                nodes.append(make_node(code=g_node, name=f"Year {g}", node_type="grade", grade_number=g, local_grade_label=f"Grade {g}", platform_subject_code="ENG"))
            c_node = f"CA-ON-{ccode}"
            nodes.append(make_node(code=c_node, name=f"{cname} ({ccode})", node_type="course", parent_code=g_node, grade_number=g, local_grade_label=f"Grade {g}", course_code=ccode, stream=stream, platform_subject_code="ENG"))
            exps = extract_expectations_from_slice(slices.get(ccode, ""), mode="numeric_eng", max_per_strand=12)
            by_strand: dict[str, list[tuple[str, str]]] = {}
            for s, ec, et in exps:
                by_strand.setdefault(s, []).append((ec, et))
            for s, items in by_strand.items():
                s_node = f"{c_node}-{s}"
                nodes.append(make_node(code=s_node, name=strand_titles.get(s, s), node_type="strand", parent_code=c_node, grade_number=g, local_grade_label=f"Grade {g}", stream=stream, platform_subject_code="ENG"))
                for ec, et in items:
                    nodes.append(make_node(code=f"{c_node}.{ec}", name=truncate(et, 140), node_type="learning_objective", parent_code=s_node, grade_number=g, local_grade_label=f"Grade {g}", stream=stream, description=et))
    write_profile(profile)


def enrich_ontario_science() -> None:
    p = os.path.join(GENERATED_DIR, "ca-on-sci-ext.json")
    profile = json.load(open(p, encoding="utf-8"))
    # Keep Grade 1-8 nodes, rebuild Grade 9-12 cleanly
    kept_nodes = [n for n in profile["nodes"] if (n.get("gradeNumber") or 0) <= 8]
    strand_titles = {
        "A": "Scientific Investigation Skills and Career Exploration",
        "B": "Biology / Strand B",
        "C": "Chemistry / Strand C",
        "D": "Earth & Space / Strand D",
        "E": "Physics / Strand E",
        "F": "Applications & Connections / Strand F",
    }
    emitted_grades: set[int] = set()
    for fn, courses in [
        ("The Ontario Curriculum - Science_Grade 9_De-streamed Course_2022.pdf", [("SNC1W", "Science, Grade 9 De-streamed")]),
        ("science910_2008.pdf", [("SNC2P", "Science, Grade 10 Applied")]),
        ("2009science11_12.pdf", [
            ("SBI3U", "Biology, Grade 11 University"),
            ("SBI3C", "Biology, Grade 11 College"),
            ("SBI4U", "Biology, Grade 12 University"),
            ("SCH3U", "Chemistry, Grade 11 University"),
            ("SCH4U", "Chemistry, Grade 12 University"),
            ("SCH4C", "Chemistry, Grade 12 College"),
            ("SPH3U", "Physics, Grade 11 University"),
            ("SPH4U", "Physics, Grade 12 University"),
            ("SPH4C", "Physics, Grade 12 College"),
            ("SES4U", "Earth and Space Science, Grade 12 University"),
            ("SVN3M", "Environmental Science, Grade 11 University/College"),
        ]),
    ]:
        slices = extract_ontario_course_slices(fn, courses)
        for ccode, cname in courses:
            g = grade_from_course_code(ccode)
            stream = ON_STREAM_MAP.get(ccode[-1])
            subj = subject_from_course_code(ccode, "GSCI")
            g_node = f"CA-ON-SCI-Y{g}"
            if g not in emitted_grades:
                emitted_grades.add(g)
                kept_nodes.append(make_node(code=g_node, name=f"Year {g}", node_type="grade", grade_number=g, local_grade_label=f"Grade {g}", platform_subject_code="GSCI"))
            c_node = f"CA-ON-{ccode}"
            kept_nodes.append(make_node(code=c_node, name=f"{cname} ({ccode})", node_type="course", parent_code=g_node, grade_number=g, local_grade_label=f"Grade {g}", course_code=ccode, stream=stream, platform_subject_code=subj))
            exps = extract_expectations_from_slice(slices.get(ccode, ""), mode="lettered", max_per_strand=12)
            by_strand: dict[str, list[tuple[str, str]]] = {}
            for s, ec, et in exps:
                by_strand.setdefault(s, []).append((ec, et))
            for s, items in sorted(by_strand.items()):
                s_node = f"{c_node}-{s}"
                kept_nodes.append(make_node(code=s_node, name=strand_titles.get(s, f"Strand {s}"), node_type="strand", parent_code=c_node, grade_number=g, local_grade_label=f"Grade {g}", stream=stream, platform_subject_code=subj))
                for ec, et in items:
                    kept_nodes.append(make_node(code=f"{c_node}.{ec}", name=truncate(et, 140), node_type="learning_objective", parent_code=s_node, grade_number=g, local_grade_label=f"Grade {g}", stream=stream, description=et))
    profile["nodes"] = kept_nodes
    write_profile(profile)


def enrich_ontario_math_11_12() -> None:
    p = os.path.join(GENERATED_DIR, "ca-on-math-ext.json")
    profile = json.load(open(p, encoding="utf-8"))
    # Keep Grade 1-9 nodes (incl. MTH1W), rebuild Grade 11-12 cleanly
    kept_nodes = [n for n in profile["nodes"] if (n.get("gradeNumber") or 0) <= 9]
    courses = [
        ("MCR3U", "Functions"),
        ("MCF3M", "Functions and Applications"),
        ("MBF3C", "Foundations for College Mathematics"),
        ("MEL3E", "Mathematics for Work and Everyday Life"),
        ("MHF4U", "Advanced Functions"),
        ("MCV4U", "Calculus and Vectors"),
        ("MDM4U", "Mathematics of Data Management"),
        ("MCT4C", "Mathematics for College Technology"),
        ("MAP4C", "Foundations for College Mathematics"),
        ("MEL4E", "Mathematics for Work and Everyday Life"),
    ]
    slices = extract_ontario_course_slices("math1112EN_DCP.pdf", courses)
    emitted_grades: set[int] = set()
    for ccode, cname in courses:
        g = grade_from_course_code(ccode)
        stream = ON_STREAM_MAP.get(ccode[-1])
        subj = subject_from_course_code(ccode, "MAT")
        g_node = f"CA-ON-MATH-Y{g}"
        if g not in emitted_grades:
            emitted_grades.add(g)
            kept_nodes.append(make_node(code=g_node, name=f"Year {g}", node_type="grade", grade_number=g, local_grade_label=f"Grade {g}", platform_subject_code="MAT"))
        c_node = f"CA-ON-{ccode}"
        kept_nodes.append(make_node(code=c_node, name=f"{cname} ({ccode})", node_type="course", parent_code=g_node, grade_number=g, local_grade_label=f"Grade {g}", course_code=ccode, stream=stream, platform_subject_code=subj))
        exps = extract_expectations_from_slice(slices.get(ccode, ""), mode="numeric_math", max_per_strand=12)
        by_strand: dict[str, list[tuple[str, str]]] = {}
        for s, ec, et in exps:
            by_strand.setdefault(s, []).append((ec, et))
        for s, items in sorted(by_strand.items()):
            s_node = f"{c_node}-{s}"
            kept_nodes.append(make_node(code=s_node, name=f"Strand {s}", node_type="strand", parent_code=c_node, grade_number=g, local_grade_label=f"Grade {g}", stream=stream, platform_subject_code=subj))
            for ec, et in items:
                kept_nodes.append(make_node(code=f"{c_node}.{ec}", name=truncate(et, 140), node_type="learning_objective", parent_code=s_node, grade_number=g, local_grade_label=f"Grade {g}", stream=stream, description=et))
    profile["nodes"] = kept_nodes
    write_profile(profile)


if __name__ == "__main__":
    rebuild_ontario_english()
    enrich_ontario_science()
    enrich_ontario_math_11_12()
