"""Extract Alberta Education Curriculum (CA-AB).

Confirmed scope from plan:
- K–6 (2027-01-01 exports): Math, Science, English Language Arts and Literature
- Grades 7–9 Draft (2027-01-01 exports): Mathematics (Draft), Science (Draft);
  ELA 7–9 from ela-7-to-9.pdf (no 2027 draft PDF in resources/)
- Senior High 10–12 + Math 31 + K&E streams (8–9 and 10–30)
"""
from __future__ import annotations

import re
import pdfplumber
from typing import Any

from common import (
    clean_text,
    extract_bullet_items,
    make_node,
    pdf_path,
    slug_code,
    truncate,
    write_profile,
)

SOURCE_URL = "https://curriculum.learnalberta.ca/"


def parse_alberta_2027_grid(
    *,
    filename: str,
    prefix: str,
    subject_code: str,
    version_tag: str,
    nodes: list[dict[str, Any]],
) -> None:
    """Fast parser for Alberta LearnAlberta 2027 grid PDFs (K-6 and Draft 7-9).
    Uses extract_words() + column x0 clustering (avoids slow pdfplumber extract_tables()).
    """
    path = pdf_path(filename)
    buckets: dict[tuple[int, str], list[str]] = {}
    print(f"  -> parsing {filename}...", flush=True)

    with pdfplumber.open(path) as pdf:
        current_idea = ""
        current_grades: list[int] = []

        for page in pdf.pages:
            raw_text = page.extract_text() or ""
            # Track Organizing Idea (e.g., "Organizing Idea Number: ...")
            idea_m = re.search(r"Organizing Idea\s+([^:\n]+?)(?::|\n)", raw_text)
            if idea_m:
                cand = clean_text(idea_m.group(1))
                if 2 < len(cand) < 80:
                    current_idea = cand

            # Detect grade column headers in the top band
            header_line = raw_text[:280]
            found_grades: list[int] = []
            if re.search(r"\bKindergarten\b", header_line, re.I):
                found_grades.append(0)
            for gm in re.findall(r"\bGrade\s+(\d{1,2})\b", header_line):
                gi = int(gm)
                if 1 <= gi <= 12 and gi not in found_grades:
                    found_grades.append(gi)
            if found_grades:
                current_grades = sorted(found_grades)

            # Extract Learning Outcome block cleanly
            lo_m = re.search(
                r"Learning Outcome\s+(.+?)(?=\n\s*(?:Knowledge|Understanding|Skills\s*&|Guiding Question|Organizing Idea|©\s*202)|$)",
                raw_text,
                re.S,
            )
            if lo_m and current_idea and current_grades:
                # Use word x0 clustering to assign Learning Outcome text to the right grade column
                words = page.extract_words(keep_blank_chars=False) or []
                col_headers: list[tuple[float, int]] = []
                for idx, w in enumerate(words):
                    if w["top"] > 140:
                        continue
                    wt = w["text"].lower()
                    if wt == "kindergarten":
                        col_headers.append((w["x0"], 0))
                    elif wt == "grade" and idx + 1 < len(words) and words[idx + 1]["text"].isdigit():
                        gi = int(words[idx + 1]["text"])
                        if 1 <= gi <= 12:
                            col_headers.append((w["x0"], gi))
                col_headers.sort()

                # Find vertical band for "Learning Outcome"
                lo_top = None
                lo_bottom = None
                for idx, w in enumerate(words):
                    if w["text"] == "Learning" and idx + 1 < len(words) and words[idx + 1]["text"] == "Outcome":
                        lo_top = w["top"] - 4
                        break
                if lo_top is not None:
                    for w in words:
                        if w["top"] > lo_top + 10 and w["text"] in ("Knowledge", "Understanding", "Skills"):
                            if w["x0"] < 140:
                                lo_bottom = w["top"] - 2
                                break
                    if lo_bottom is None:
                        lo_bottom = lo_top + 140

                    if col_headers:
                        # Compute column x boundaries
                        boundaries: list[tuple[float, float, int]] = []
                        for ci, (hx, gnum) in enumerate(col_headers):
                            left = hx - 20 if ci > 0 else 85.0
                            right = col_headers[ci + 1][0] - 20 if ci + 1 < len(col_headers) else page.width
                            boundaries.append((left, right, gnum))

                        for left, right, gnum in boundaries:
                            col_words = [
                                w["text"]
                                for w in words
                                if lo_top <= w["top"] <= lo_bottom and left <= w["x0"] < right
                            ]
                            outcome = truncate(" ".join(col_words), 450)
                            if len(outcome) >= 20:
                                key = (gnum, current_idea)
                                buckets.setdefault(key, [])
                                if outcome not in buckets[key]:
                                    buckets[key].append(outcome)
                    else:
                        lo_text = truncate(lo_m.group(1), 450)
                        if len(lo_text) >= 20:
                            key = (current_grades[0], current_idea)
                            buckets.setdefault(key, [])
                            if lo_text not in buckets[key]:
                                buckets[key].append(lo_text)

    # Emit nodes cleanly grouped by Grade -> Course -> Organizing Idea (strand) -> Outcomes
    emitted_grades: set[int] = set()
    for (g, idea), outcomes in sorted(buckets.items()):
        if g not in emitted_grades:
            emitted_grades.add(g)
            local = "Kindergarten" if g == 0 else f"Grade {g}"
            g_code = f"{prefix}-Y{g}"
            c_code = f"{prefix}-Y{g}-COURSE"
            nodes.append(
                make_node(
                    code=g_code,
                    name="Kindergarten" if g == 0 else f"Year {g}",
                    node_type="grade",
                    grade_number=g,
                    local_grade_label=local,
                    platform_subject_code=subject_code,
                )
            )
            nodes.append(
                make_node(
                    code=c_code,
                    name=f"{local} ({version_tag})",
                    node_type="course",
                    parent_code=g_code,
                    grade_number=g,
                    local_grade_label=local,
                    course_code=f"AB-{subject_code}-{'K' if g == 0 else g}",
                    description=f"Alberta Education {version_tag} — {local}",
                    platform_subject_code=subject_code,
                )
            )

        c_code = f"{prefix}-Y{g}-COURSE"
        s_code = f"{prefix}-Y{g}-{slug_code(idea, 22)}"
        local = "Kindergarten" if g == 0 else f"Grade {g}"
        nodes.append(
            make_node(
                code=s_code,
                name=idea,
                node_type="strand",
                parent_code=c_code,
                grade_number=g,
                local_grade_label=local,
                platform_subject_code=subject_code,
            )
        )
        for idx, o in enumerate(outcomes[:30], 1):
            nodes.append(
                make_node(
                    code=f"{s_code}.{idx}",
                    name=truncate(o, 140),
                    node_type="learning_objective",
                    parent_code=s_code,
                    grade_number=g,
                    local_grade_label=local,
                    description=o,
                )
            )


def extract_pos_sections(
    *,
    filename: str,
    prefix: str,
    subject_code: str,
    courses: list[dict[str, Any]],
    nodes: list[dict[str, Any]],
) -> None:
    """Extracts Alberta Program of Studies (10-12, Math 31, ELA 7-9, K&E) courses cleanly."""
    path = pdf_path(filename)
    full_pages: list[str] = []
    with pdfplumber.open(path) as pdf:
        for page in pdf.pages:
            full_pages.append(page.extract_text() or "")
    full_text = "\n".join(full_pages)

    # Emit unique grade parents first
    emitted_grades: set[tuple[int, str]] = set()
    for c in courses:
        g_num = c["grade_number"]
        g_code = f"{prefix}-Y{g_num}"
        if (g_num, g_code) not in emitted_grades:
            emitted_grades.add((g_num, g_code))
            nodes.append(
                make_node(
                    code=g_code,
                    name=f"Year {g_num}",
                    node_type="grade",
                    grade_number=g_num,
                    local_grade_label=f"Grade {g_num}",
                    platform_subject_code=subject_code,
                )
            )

        c_code = f"{prefix}-{slug_code(c['course_code'], 20)}"
        nodes.append(
            make_node(
                code=c_code,
                name=c["name"],
                node_type="course",
                parent_code=g_code,
                grade_number=g_num,
                local_grade_label=c["local_label"],
                course_code=c["course_code"],
                stream=c.get("stream"),
                platform_subject_code=c.get("platform_subject_code", subject_code),
            )
        )

        # Find unit/strand/topic headings matching course regex
        marker = c.get("marker")
        section_text = full_text
        if marker:
            m = re.search(marker, full_text, re.I)
            if m:
                start = m.start()
                end = len(full_text)
                if c.get("end_marker"):
                    em = re.search(c["end_marker"], full_text[start + 20 :], re.I)
                    if em:
                        end = start + 20 + em.start()
                section_text = full_text[start:end]

        # Extract Unit / General Outcome / Topic headings cleanly
        unit_re = re.compile(
            r"(?im)^(Unit\s+[A-Z0-9]+[:\s–\-]+[^\n]{4,100}|General Outcome\s+\d+[:\s–\-]*[^\n]{4,100}|Strand:\s*[^\n]{4,80}|Topic:\s*[^\n]{4,80})"
        )
        matches = list(unit_re.finditer(section_text))
        if matches:
            seen_units: set[str] = set()
            for i, um in enumerate(matches[:14]):
                heading = clean_text(um.group(1))
                u_slug = slug_code(heading, 20)
                if u_slug in seen_units:
                    continue
                seen_units.add(u_slug)
                s_code = f"{c_code}-{u_slug}"
                nodes.append(
                    make_node(
                        code=s_code,
                        name=truncate(heading, 180),
                        node_type="strand",
                        parent_code=c_code,
                        grade_number=g_num,
                        local_grade_label=c["local_label"],
                        stream=c.get("stream"),
                        platform_subject_code=c.get("platform_subject_code", subject_code),
                    )
                )
                u_end = matches[i + 1].start() if i + 1 < len(matches) else min(len(section_text), um.end() + 4500)
                bullets = extract_bullet_items(section_text[um.end() : u_end], min_len=24, max_items=12)
                for j, b in enumerate(bullets, 1):
                    nodes.append(
                        make_node(
                            code=f"{s_code}.{j}",
                            name=truncate(b, 140),
                            node_type="learning_objective",
                            parent_code=s_code,
                            grade_number=g_num,
                            local_grade_label=c["local_label"],
                            stream=c.get("stream"),
                            description=b,
                        )
                    )
        else:
            # Fallback: extract representative specific outcome bullets under Core Outcomes strand
            s_code = f"{c_code}-OUTCOMES"
            nodes.append(
                make_node(
                    code=s_code,
                    name=f"{c['name']} — Core Outcomes",
                    node_type="strand",
                    parent_code=c_code,
                    grade_number=g_num,
                    local_grade_label=c["local_label"],
                    stream=c.get("stream"),
                    platform_subject_code=c.get("platform_subject_code", subject_code),
                )
            )
            bullets = extract_bullet_items(section_text[:25000], min_len=28, max_items=20)
            for j, b in enumerate(bullets, 1):
                nodes.append(
                    make_node(
                        code=f"{s_code}.{j}",
                        name=truncate(b, 140),
                        node_type="learning_objective",
                        parent_code=s_code,
                        grade_number=g_num,
                        local_grade_label=c["local_label"],
                        stream=c.get("stream"),
                        description=b,
                    )
                )


def extract_alberta_math() -> None:
    profile = {
        "shortCode": "CA-AB-MATH",
        "name": "Alberta Mathematics Curriculum (K–12 & Math 31)",
        "countryCode": "CA",
        "jurisdictionCode": "CA-AB",
        "authority": "Alberta Education",
        "description": "Alberta K–6 (2027 export), Draft 7–9 (2027 export), Grades 10–12 Program of Studies, Math 31 Calculus, and Knowledge & Employability Mathematics.",
        "version": "K–6 Current / 7–9 Draft 2027 / 10–12 PoS",
        "sourceUrl": SOURCE_URL,
        "nodes": [],
    }
    nodes = profile["nodes"]
    parse_alberta_2027_grid(filename="Mathematics (K–6)-2027-01-01.pdf", prefix="CA-AB-MAT", subject_code="MAT", version_tag="K–6", nodes=nodes)
    parse_alberta_2027_grid(filename="Mathematics (7–9)-2027-01-01.pdf", prefix="CA-AB-MAT", subject_code="MAT", version_tag="Draft 2027", nodes=nodes)

    extract_pos_sections(
        filename="math10to12.pdf",
        prefix="CA-AB-MAT",
        subject_code="MAT",
        nodes=nodes,
        courses=[
            {"course_code": "AB-MAT-10C", "name": "Mathematics 10C (Combined)", "grade_number": 10, "local_label": "Grade 10 (10C)", "stream": "combined", "marker": r"MATHEMATICS 10C\b", "end_marker": r"MATHEMATICS 10-3\b"},
            {"course_code": "AB-MAT-10-3", "name": "Mathematics 10-3", "grade_number": 10, "local_label": "Grade 10 (10-3)", "stream": "dash-3", "marker": r"MATHEMATICS 10-3\b", "end_marker": r"MATHEMATICS 20-1\b"},
            {"course_code": "AB-MAT-20-1", "name": "Mathematics 20-1", "grade_number": 11, "local_label": "Grade 11 (20-1)", "stream": "dash-1", "marker": r"MATHEMATICS 20-1\b", "end_marker": r"MATHEMATICS 20-2\b"},
            {"course_code": "AB-MAT-20-2", "name": "Mathematics 20-2", "grade_number": 11, "local_label": "Grade 11 (20-2)", "stream": "dash-2", "marker": r"MATHEMATICS 20-2\b", "end_marker": r"MATHEMATICS 20-3\b"},
            {"course_code": "AB-MAT-20-3", "name": "Mathematics 20-3", "grade_number": 11, "local_label": "Grade 11 (20-3)", "stream": "dash-3", "marker": r"MATHEMATICS 20-3\b", "end_marker": r"MATHEMATICS 30-1\b"},
            {"course_code": "AB-MAT-30-1", "name": "Mathematics 30-1", "grade_number": 12, "local_label": "Grade 12 (30-1)", "stream": "dash-1", "marker": r"MATHEMATICS 30-1\b", "end_marker": r"MATHEMATICS 30-2\b"},
            {"course_code": "AB-MAT-30-2", "name": "Mathematics 30-2", "grade_number": 12, "local_label": "Grade 12 (30-2)", "stream": "dash-2", "marker": r"MATHEMATICS 30-2\b", "end_marker": r"MATHEMATICS 30-3\b"},
            {"course_code": "AB-MAT-30-3", "name": "Mathematics 30-3", "grade_number": 12, "local_label": "Grade 12 (30-3)", "stream": "dash-3", "marker": r"MATHEMATICS 30-3\b"},
        ],
    )
    extract_pos_sections(
        filename="math31.pdf",
        prefix="CA-AB-MAT",
        subject_code="CALC",
        nodes=nodes,
        courses=[
            {"course_code": "AB-MAT-31", "name": "Mathematics 31 (Calculus)", "grade_number": 12, "local_label": "Grade 12 (Math 31)", "stream": "calculus", "platform_subject_code": "CALC"},
        ],
    )
    extract_pos_sections(
        filename="kemath89.pdf",
        prefix="CA-AB-MAT",
        subject_code="MAT",
        nodes=nodes,
        courses=[
            {"course_code": "AB-KE-MAT-8", "name": "Knowledge & Employability Math 8", "grade_number": 8, "local_label": "Grade 8 (K&E)", "stream": "ke"},
            {"course_code": "AB-KE-MAT-9", "name": "Knowledge & Employability Math 9", "grade_number": 9, "local_label": "Grade 9 (K&E)", "stream": "ke"},
        ],
    )
    extract_pos_sections(
        filename="kemath1020.pdf",
        prefix="CA-AB-MAT",
        subject_code="MAT",
        nodes=nodes,
        courses=[
            {"course_code": "AB-KE-MAT-10-4", "name": "Knowledge & Employability Math 10-4", "grade_number": 10, "local_label": "Grade 10 (10-4 K&E)", "stream": "ke"},
            {"course_code": "AB-KE-MAT-20-4", "name": "Knowledge & Employability Math 20-4", "grade_number": 11, "local_label": "Grade 11 (20-4 K&E)", "stream": "ke"},
        ],
    )
    write_profile(profile)


def extract_alberta_science() -> None:
    profile = {
        "shortCode": "CA-AB-SCI",
        "name": "Alberta Science Curriculum (K–12: General, Bio, Chem, Phys)",
        "countryCode": "CA",
        "jurisdictionCode": "CA-AB",
        "authority": "Alberta Education",
        "description": "Alberta K–6 (2027 export), Draft 7–9 (2027 export), Science 10/14-24/20-30, Biology 20–30, Chemistry 20–30, Physics 20–30, and K&E Science.",
        "version": "K–6 Current / 7–9 Draft 2027 / 10–12 PoS (2014)",
        "sourceUrl": SOURCE_URL,
        "nodes": [],
    }
    nodes = profile["nodes"]
    parse_alberta_2027_grid(filename="Science (K–6)-2027-01-01.pdf", prefix="CA-AB-SCI", subject_code="GSCI", version_tag="K–6", nodes=nodes)
    parse_alberta_2027_grid(filename="Science (7–9)-2027-01-01.pdf", prefix="CA-AB-SCI", subject_code="GSCI", version_tag="Draft 2027", nodes=nodes)

    for fn, courses in [
        ("pos-science-10.pdf", [{"course_code": "AB-SCI-10", "name": "Science 10", "grade_number": 10, "local_label": "Grade 10 (Sci 10)", "platform_subject_code": "GSCI"}]),
        ("pos-science-14-24.pdf", [
            {"course_code": "AB-SCI-14", "name": "Science 14", "grade_number": 10, "local_label": "Grade 10 (Sci 14)", "stream": "applied", "platform_subject_code": "GSCI", "marker": r"SCIENCE 14\b", "end_marker": r"SCIENCE 24\b"},
            {"course_code": "AB-SCI-24", "name": "Science 24", "grade_number": 11, "local_label": "Grade 11 (Sci 24)", "stream": "applied", "platform_subject_code": "GSCI", "marker": r"SCIENCE 24\b"},
        ]),
        ("pos-science-20-30.pdf", [
            {"course_code": "AB-SCI-20", "name": "Science 20", "grade_number": 11, "local_label": "Grade 11 (Sci 20)", "platform_subject_code": "GSCI", "marker": r"SCIENCE 20\b", "end_marker": r"SCIENCE 30\b"},
            {"course_code": "AB-SCI-30", "name": "Science 30", "grade_number": 12, "local_label": "Grade 12 (Sci 30)", "platform_subject_code": "GSCI", "marker": r"SCIENCE 30\b"},
        ]),
        ("pos-bio-20-30.pdf", [
            {"course_code": "AB-BIO-20", "name": "Biology 20", "grade_number": 11, "local_label": "Grade 11 (Bio 20)", "platform_subject_code": "BIO", "marker": r"BIOLOGY 20\b", "end_marker": r"BIOLOGY 30\b"},
            {"course_code": "AB-BIO-30", "name": "Biology 30", "grade_number": 12, "local_label": "Grade 12 (Bio 30)", "platform_subject_code": "BIO", "marker": r"BIOLOGY 30\b"},
        ]),
        ("pos-chem-20-30.pdf", [
            {"course_code": "AB-CHEM-20", "name": "Chemistry 20", "grade_number": 11, "local_label": "Grade 11 (Chem 20)", "platform_subject_code": "CHEM", "marker": r"CHEMISTRY 20\b", "end_marker": r"CHEMISTRY 30\b"},
            {"course_code": "AB-CHEM-30", "name": "Chemistry 30", "grade_number": 12, "local_label": "Grade 12 (Chem 30)", "platform_subject_code": "CHEM", "marker": r"CHEMISTRY 30\b"},
        ]),
        ("pos-phys-20-30.pdf", [
            {"course_code": "AB-PHYS-20", "name": "Physics 20", "grade_number": 11, "local_label": "Grade 11 (Phys 20)", "platform_subject_code": "PHY", "marker": r"PHYSICS 20\b", "end_marker": r"PHYSICS 30\b"},
            {"course_code": "AB-PHYS-30", "name": "Physics 30", "grade_number": 12, "local_label": "Grade 12 (Phys 30)", "platform_subject_code": "PHY", "marker": r"PHYSICS 30\b"},
        ]),
        ("kesci89.pdf", [
            {"course_code": "AB-KE-SCI-8", "name": "Knowledge & Employability Science 8", "grade_number": 8, "local_label": "Grade 8 (K&E)", "stream": "ke", "platform_subject_code": "GSCI"},
            {"course_code": "AB-KE-SCI-9", "name": "Knowledge & Employability Science 9", "grade_number": 9, "local_label": "Grade 9 (K&E)", "stream": "ke", "platform_subject_code": "GSCI"},
        ]),
        ("kesci1020.pdf", [
            {"course_code": "AB-KE-SCI-10-4", "name": "Knowledge & Employability Science 10-4", "grade_number": 10, "local_label": "Grade 10 (10-4 K&E)", "stream": "ke", "platform_subject_code": "GSCI"},
            {"course_code": "AB-KE-SCI-20-4", "name": "Knowledge & Employability Science 20-4", "grade_number": 11, "local_label": "Grade 11 (20-4 K&E)", "stream": "ke", "platform_subject_code": "GSCI"},
        ]),
    ]:
        extract_pos_sections(filename=fn, prefix="CA-AB-SCI", subject_code="GSCI", courses=courses, nodes=nodes)

    write_profile(profile)


def extract_alberta_ela() -> None:
    profile = {
        "shortCode": "CA-AB-ELA",
        "name": "Alberta English Language Arts & Literature (K–12)",
        "countryCode": "CA",
        "jurisdictionCode": "CA-AB",
        "authority": "Alberta Education",
        "description": "Alberta K–6 ELA & Literature (2027 export), ELA 7–9, ELA 10–12 (dash-1 & dash-2), and Knowledge & Employability ELA.",
        "version": "K–6 Current / 7–12 PoS",
        "sourceUrl": SOURCE_URL,
        "nodes": [],
    }
    nodes = profile["nodes"]
    parse_alberta_2027_grid(filename="English Language Arts and Literature (K–6)-2027-01-01.pdf", prefix="CA-AB-ELA", subject_code="ENG", version_tag="K–6", nodes=nodes)
    extract_pos_sections(
        filename="ela-7-to-9.pdf",
        prefix="CA-AB-ELA",
        subject_code="ENG",
        nodes=nodes,
        courses=[
            {"course_code": "AB-ELA-7", "name": "English Language Arts 7", "grade_number": 7, "local_label": "Grade 7"},
            {"course_code": "AB-ELA-8", "name": "English Language Arts 8", "grade_number": 8, "local_label": "Grade 8"},
            {"course_code": "AB-ELA-9", "name": "English Language Arts 9", "grade_number": 9, "local_label": "Grade 9"},
        ],
    )
    extract_pos_sections(
        filename="ela-pos-10-12.pdf",
        prefix="CA-AB-ELA",
        subject_code="ENG",
        nodes=nodes,
        courses=[
            {"course_code": "AB-ELA-10-1", "name": "English Language Arts 10-1", "grade_number": 10, "local_label": "Grade 10 (10-1)", "stream": "dash-1"},
            {"course_code": "AB-ELA-10-2", "name": "English Language Arts 10-2", "grade_number": 10, "local_label": "Grade 10 (10-2)", "stream": "dash-2"},
            {"course_code": "AB-ELA-20-1", "name": "English Language Arts 20-1", "grade_number": 11, "local_label": "Grade 11 (20-1)", "stream": "dash-1"},
            {"course_code": "AB-ELA-20-2", "name": "English Language Arts 20-2", "grade_number": 11, "local_label": "Grade 11 (20-2)", "stream": "dash-2"},
            {"course_code": "AB-ELA-30-1", "name": "English Language Arts 30-1", "grade_number": 12, "local_label": "Grade 12 (30-1)", "stream": "dash-1"},
            {"course_code": "AB-ELA-30-2", "name": "English Language Arts 30-2", "grade_number": 12, "local_label": "Grade 12 (30-2)", "stream": "dash-2"},
        ],
    )
    extract_pos_sections(
        filename="keela89.pdf",
        prefix="CA-AB-ELA",
        subject_code="ENG",
        nodes=nodes,
        courses=[
            {"course_code": "AB-KE-ELA-8", "name": "Knowledge & Employability ELA 8", "grade_number": 8, "local_label": "Grade 8 (K&E)", "stream": "ke"},
            {"course_code": "AB-KE-ELA-9", "name": "Knowledge & Employability ELA 9", "grade_number": 9, "local_label": "Grade 9 (K&E)", "stream": "ke"},
        ],
    )
    extract_pos_sections(
        filename="keela102030.pdf",
        prefix="CA-AB-ELA",
        subject_code="ENG",
        nodes=nodes,
        courses=[
            {"course_code": "AB-KE-ELA-10-4", "name": "Knowledge & Employability ELA 10-4", "grade_number": 10, "local_label": "Grade 10 (10-4 K&E)", "stream": "ke"},
            {"course_code": "AB-KE-ELA-20-4", "name": "Knowledge & Employability ELA 20-4", "grade_number": 11, "local_label": "Grade 11 (20-4 K&E)", "stream": "ke"},
            {"course_code": "AB-KE-ELA-30-4", "name": "Knowledge & Employability ELA 30-4", "grade_number": 12, "local_label": "Grade 12 (30-4 K&E)", "stream": "ke"},
        ],
    )
    write_profile(profile)


def main() -> None:
    extract_alberta_math()
    extract_alberta_science()
    extract_alberta_ela()


if __name__ == "__main__":
    main()
