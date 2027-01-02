"""Extract UK National Curriculum in England (Primary KS1-KS2 & Secondary KS3-KS4)
for EVERY subject supported in Eduvia's platform_subjects catalog.

Sources:
- PRIMARY_national_curriculum.pdf (201p, DfE Sept 2013)
- Secondary_national_curriculum_corrected_PDF.pdf (105p, DfE Dec 2014)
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

PRIMARY_PDF = pdf_path("PRIMARY_national_curriculum.pdf")
SECONDARY_PDF = pdf_path("Secondary_national_curriculum_corrected_PDF.pdf")
SOURCE_URL = "https://www.gov.uk/government/collections/national-curriculum"


def read_pages(path: str, start_1based: int, end_1based: int) -> list[tuple[int, str]]:
    out: list[tuple[int, str]] = []
    with pdfplumber.open(path) as pdf:
        for p in range(start_1based - 1, min(end_1based, len(pdf.pages))):
            out.append((p + 1, pdf.pages[p].extract_text() or ""))
    return out


def join_pages(path: str, start_1based: int, end_1based: int) -> str:
    return "\n".join(txt for _, txt in read_pages(path, start_1based, end_1based))


def strip_notes_and_guidance(text: str, strand_headings: list[str] | None = None) -> str:
    """Keeps statutory requirement blocks, drops lengthy non-statutory Notes and guidance tables."""
    kept: list[str] = []
    in_notes = False
    extra = "|".join(re.escape(h) for h in (strand_headings or []))
    reset_pattern = (
        r"^(Statutory requirements|Pupils should be taught to|Subject content|Working scientifically|"
        r"Number\s*[–:\-]|Measurement|Geometry|Statistics|Algebra|Ratio|Probability|"
        r"Reading\s*[–:\-]|Writing\s*[–:\-]|Grammar and vocabulary|Spoken English|Spoken language|"
        r"Biology|Chemistry|Physics|Key stage \d|Year \d"
        + (f"|{extra}" if extra else "")
        + r")\b"
    )
    reset_re = re.compile(reset_pattern, re.I)
    header_re = re.compile(
        r"^(Science|Mathematics|English|Computing|History|Geography|Art and design|Music|Physical education|Citizenship)\s*$",
        re.I,
    )
    for line in text.splitlines():
        s = line.strip()
        if header_re.match(s) or re.fullmatch(r"\d{1,3}", s):
            continue
        if re.match(r"^Notes and guidance\b", s, re.I):
            in_notes = True
            continue
        if reset_re.match(s):
            in_notes = False
        if not in_notes:
            kept.append(line)
    return "\n".join(kept)


def parse_uk_strands_and_objectives(
    *,
    short_prefix: str,
    course_code: str,
    grade_number: int | None,
    grade_level: str,
    local_label: str,
    text: str,
    strand_headings: list[str],
    nodes: list[dict[str, Any]],
) -> None:
    cleaned = strip_notes_and_guidance(text, strand_headings)
    # Build regex matching known statutory strand headings cleanly
    pattern_parts = [re.escape(h) for h in strand_headings]
    if not pattern_parts:
        bullets = extract_bullet_items(cleaned, max_items=40)
        if bullets:
            strand_id = f"{short_prefix}-CONTENT"
            nodes.append(
                make_node(
                    code=strand_id,
                    name="Subject content",
                    node_type="strand",
                    parent_code=course_code,
                    grade_number=grade_number,
                    grade_level=grade_level,
                    local_grade_label=local_label,
                )
            )
            for idx, b in enumerate(bullets, 1):
                nodes.append(
                    make_node(
                        code=f"{strand_id}.{idx}",
                        name=truncate(b, 140),
                        node_type="learning_objective",
                        parent_code=strand_id,
                        grade_number=grade_number,
                        grade_level=grade_level,
                        local_grade_label=local_label,
                        description=b,
                    )
                )
        return

    heading_re = re.compile(
        r"(?im)^(" + "|".join(pattern_parts) + r")\s*(?:[:\-–—].*)?$"
    )
    matches = list(heading_re.finditer(cleaned))
    if not matches:
        # Fallback: single strand with bullets
        bullets = extract_bullet_items(cleaned, max_items=40)
        if bullets:
            strand_id = f"{short_prefix}-CORE"
            nodes.append(
                make_node(
                    code=strand_id,
                    name="Core programme of study",
                    node_type="strand",
                    parent_code=course_code,
                    grade_number=grade_number,
                    grade_level=grade_level,
                    local_grade_label=local_label,
                )
            )
            for idx, b in enumerate(bullets, 1):
                nodes.append(
                    make_node(
                        code=f"{strand_id}.{idx}",
                        name=truncate(b, 140),
                        node_type="learning_objective",
                        parent_code=strand_id,
                        grade_number=grade_number,
                        grade_level=grade_level,
                        local_grade_label=local_label,
                        description=b,
                    )
                )
        return

    seen_strands: dict[str, str] = {}
    for i, m in enumerate(matches):
        heading = clean_text(m.group(1))
        end = matches[i + 1].start() if i + 1 < len(matches) else len(cleaned)
        body = cleaned[m.end() : end]
        bullets = extract_bullet_items(body, max_items=28)
        if not bullets:
            continue
        s_slug = slug_code(heading, 20)
        strand_code = f"{short_prefix}-{s_slug}"
        if strand_code not in seen_strands:
            seen_strands[strand_code] = heading
            nodes.append(
                make_node(
                    code=strand_code,
                    name=heading,
                    node_type="strand",
                    parent_code=course_code,
                    grade_number=grade_number,
                    grade_level=grade_level,
                    local_grade_label=local_label,
                )
            )
        existing_count = sum(
            1 for n in nodes if n.get("parentCode") == strand_code and n["nodeType"] == "learning_objective"
        )
        for j, b in enumerate(bullets, 1):
            nodes.append(
                make_node(
                    code=f"{strand_code}.{existing_count + j}",
                    name=truncate(b, 140),
                    node_type="learning_objective",
                    parent_code=strand_code,
                    grade_number=grade_number,
                    grade_level=grade_level,
                    local_grade_label=local_label,
                    description=b,
                )
            )


def build_profile_base(
    *, short_code: str, name: str, description: str, version: str
) -> dict[str, Any]:
    return {
        "shortCode": short_code,
        "name": name,
        "countryCode": "GB",
        "jurisdictionCode": "GB-ENG",
        "authority": "Department for Education (England)",
        "description": description,
        "version": version,
        "sourceUrl": SOURCE_URL,
        "nodes": [],
    }


def extract_uk_math() -> None:
    profile = build_profile_base(
        short_code="GB-ENG-NC-MATH",
        name="National Curriculum in England: Mathematics (Years 1–11)",
        description="DfE statutory programmes of study for Mathematics covering Key Stages 1–4 (Years 1–11).",
        version="DfE 2013/2014",
    )
    nodes = profile["nodes"]
    math_strands_primary = [
        "Number – number and place value",
        "Number – addition and subtraction",
        "Number – multiplication and division",
        "Number – fractions",
        "Number – addition, subtraction, multiplication and division",
        "Ratio and proportion",
        "Algebra",
        "Measurement",
        "Geometry – properties of shapes",
        "Geometry – position and direction",
        "Statistics",
    ]
    year_ranges = [
        (1, PRIMARY_PDF, 102, 106, "Year 1 (KS1)"),
        (2, PRIMARY_PDF, 107, 112, "Year 2 (KS1)"),
        (3, PRIMARY_PDF, 114, 119, "Year 3 (Lower KS2)"),
        (4, PRIMARY_PDF, 120, 125, "Year 4 (Lower KS2)"),
        (5, PRIMARY_PDF, 127, 134, "Year 5 (Upper KS2)"),
        (6, PRIMARY_PDF, 135, 141, "Year 6 (Upper KS2)"),
    ]
    for yr, pdf_file, s_p, e_p, local in year_ranges:
        g_code = f"GB-ENG-MAT-Y{yr}"
        c_code = f"GB-ENG-MAT-Y{yr}-COURSE"
        nodes.append(
            make_node(
                code=g_code,
                name=f"Year {yr}",
                node_type="grade",
                grade_number=yr,
                local_grade_label=local,
                platform_subject_code="MAT",
            )
        )
        nodes.append(
            make_node(
                code=c_code,
                name=f"Mathematics — Year {yr}",
                node_type="course",
                parent_code=g_code,
                grade_number=yr,
                local_grade_label=local,
                course_code=f"NC-MAT-Y{yr}",
                platform_subject_code="MAT",
            )
        )
        parse_uk_strands_and_objectives(
            short_prefix=f"GB-ENG-MAT-Y{yr}",
            course_code=c_code,
            grade_number=yr,
            grade_level=f"Year {yr}",
            local_label=local,
            text=join_pages(pdf_file, s_p, e_p),
            strand_headings=math_strands_primary,
            nodes=nodes,
        )

    sec_strands = [
        "Number",
        "Algebra",
        "Ratio, proportion and rates of change",
        "Geometry and measures",
        "Probability",
        "Statistics",
    ]
    for label, yr, gl, local, s_p, e_p, course_code in [
        ("KS3", 7, "Years 7–9", "Key Stage 3 (Years 7–9)", 42, 47, "NC-MAT-KS3"),
        ("KS4", 10, "Years 10–11", "Key Stage 4 / GCSE (Years 10–11)", 48, 55, "NC-MAT-KS4"),
    ]:
        g_code = f"GB-ENG-MAT-{label}"
        c_code = f"GB-ENG-MAT-{label}-COURSE"
        nodes.append(
            make_node(
                code=g_code,
                name=f"Key Stage {label[-1]} ({gl})",
                node_type="keystage",
                grade_number=yr,
                grade_level=gl,
                local_grade_label=local,
                education_stage="lower_secondary" if label == "KS3" else "upper_secondary",
                platform_subject_code="MAT",
            )
        )
        nodes.append(
            make_node(
                code=c_code,
                name=f"Mathematics — {local}",
                node_type="course",
                parent_code=g_code,
                grade_number=yr,
                grade_level=gl,
                local_grade_label=local,
                course_code=course_code,
                education_stage="lower_secondary" if label == "KS3" else "upper_secondary",
                platform_subject_code="MAT",
            )
        )
        parse_uk_strands_and_objectives(
            short_prefix=f"GB-ENG-MAT-{label}",
            course_code=c_code,
            grade_number=yr,
            grade_level=gl,
            local_label=local,
            text=join_pages(SECONDARY_PDF, s_p, e_p),
            strand_headings=sec_strands,
            nodes=nodes,
        )
    write_profile(profile)


def extract_uk_science() -> None:
    profile = build_profile_base(
        short_code="GB-ENG-NC-SCI",
        name="National Curriculum in England: Science (Years 1–11)",
        description="DfE statutory programmes of study for Science covering Key Stages 1–4 (Years 1–11), including KS3–KS4 Biology, Chemistry, and Physics.",
        version="DfE 2013/2014",
    )
    nodes = profile["nodes"]
    prim_strands = [
        "Plants",
        "Animals, including humans",
        "Everyday materials",
        "Uses of everyday materials",
        "Seasonal changes",
        "Living things and their habitats",
        "Rocks",
        "Light",
        "Forces and magnets",
        "States of matter",
        "Sound",
        "Electricity",
        "Properties and changes of materials",
        "Earth and space",
        "Forces",
        "Evolution and inheritance",
        "Working scientifically",
    ]
    for yr, s_p, e_p, local in [
        (1, 148, 150, "Year 1 (KS1)"),
        (2, 151, 153, "Year 2 (KS1)"),
        (3, 157, 160, "Year 3 (Lower KS2)"),
        (4, 161, 164, "Year 4 (Lower KS2)"),
        (5, 168, 171, "Year 5 (Upper KS2)"),
        (6, 172, 175, "Year 6 (Upper KS2)"),
    ]:
        g_code = f"GB-ENG-SCI-Y{yr}"
        c_code = f"GB-ENG-SCI-Y{yr}-COURSE"
        nodes.append(
            make_node(
                code=g_code,
                name=f"Year {yr}",
                node_type="grade",
                grade_number=yr,
                local_grade_label=local,
                platform_subject_code="GSCI",
            )
        )
        nodes.append(
            make_node(
                code=c_code,
                name=f"Science — Year {yr}",
                node_type="course",
                parent_code=g_code,
                grade_number=yr,
                local_grade_label=local,
                course_code=f"NC-SCI-Y{yr}",
                platform_subject_code="GSCI",
            )
        )
        parse_uk_strands_and_objectives(
            short_prefix=f"GB-ENG-SCI-Y{yr}",
            course_code=c_code,
            grade_number=yr,
            grade_level=f"Year {yr}",
            local_label=local,
            text=join_pages(PRIMARY_PDF, s_p, e_p),
            strand_headings=prim_strands,
            nodes=nodes,
        )

    # Secondary KS3 & KS4 Science (includes Biology, Chemistry, Physics)
    sec_sci_sections = [
        ("KS3", 7, "Years 7–9", "Key Stage 3 (Years 7–9)", "lower_secondary", 58, 67, [
            ("GSCI", "Working scientifically", 58, 59),
            ("BIO", "Biology", 59, 61),
            ("CHEM", "Chemistry", 61, 64),
            ("PHY", "Physics", 64, 67),
        ]),
        ("KS4", 10, "Years 10–11", "Key Stage 4 / GCSE (Years 10–11)", "upper_secondary", 68, 79, [
            ("GSCI", "Working scientifically", 70, 71),
            ("BIO", "Biology", 71, 73),
            ("CHEM", "Chemistry", 74, 76),
            ("PHY", "Physics", 76, 79),
        ]),
    ]
    for label, yr, gl, local, stage, _, _, discs in sec_sci_sections:
        g_code = f"GB-ENG-SCI-{label}"
        nodes.append(
            make_node(
                code=g_code,
                name=f"Key Stage {label[-1]} ({gl})",
                node_type="keystage",
                grade_number=yr,
                grade_level=gl,
                local_grade_label=local,
                education_stage=stage,
                platform_subject_code="GSCI",
            )
        )
        for subj_code, title, s_p, e_p in discs:
            c_code = f"GB-ENG-SCI-{label}-{subj_code}"
            nodes.append(
                make_node(
                    code=c_code,
                    name=f"{title} — {local}",
                    node_type="course",
                    parent_code=g_code,
                    grade_number=yr,
                    grade_level=gl,
                    local_grade_label=local,
                    course_code=f"NC-{subj_code}-{label}",
                    education_stage=stage,
                    platform_subject_code=subj_code,
                )
            )
            body = strip_notes_and_guidance(join_pages(SECONDARY_PDF, s_p, e_p))
            bullets = extract_bullet_items(body, max_items=40)
            s_code = f"{c_code}-CONTENT"
            nodes.append(
                make_node(
                    code=s_code,
                    name=f"{title} statutory content",
                    node_type="strand",
                    parent_code=c_code,
                    grade_number=yr,
                    grade_level=gl,
                    local_grade_label=local,
                    education_stage=stage,
                    platform_subject_code=subj_code,
                )
            )
            for idx, b in enumerate(bullets, 1):
                nodes.append(
                    make_node(
                        code=f"{s_code}.{idx}",
                        name=truncate(b, 140),
                        node_type="learning_objective",
                        parent_code=s_code,
                        grade_number=yr,
                        grade_level=gl,
                        local_grade_label=local,
                        education_stage=stage,
                        description=b,
                    )
                )
    write_profile(profile)


def extract_uk_english() -> None:
    profile = build_profile_base(
        short_code="GB-ENG-NC-ENG",
        name="National Curriculum in England: English (Years 1–11)",
        description="DfE statutory programmes of study for English covering Key Stages 1–4 (Years 1–11).",
        version="DfE 2013/2014",
    )
    nodes = profile["nodes"]
    prim_strands = [
        "Reading – word reading",
        "Reading – comprehension",
        "Writing – transcription",
        "Writing – handwriting",
        "Writing – composition",
        "Writing – vocabulary, grammar and punctuation",
        "Spoken language",
    ]
    for label, yr, gl, local, stage, pdf_file, s_p, e_p in [
        ("Y1", 1, "Year 1", "Year 1 (KS1)", "primary", PRIMARY_PDF, 19, 25),
        ("Y2", 2, "Year 2", "Year 2 (KS1)", "primary", PRIMARY_PDF, 26, 32),
        ("Y3-4", 3, "Years 3–4", "Lower KS2 (Years 3–4)", "primary", PRIMARY_PDF, 33, 40),
        ("Y5-6", 5, "Years 5–6", "Upper KS2 (Years 5–6)", "primary", PRIMARY_PDF, 41, 48),
    ]:
        g_code = f"GB-ENG-ENG-{label}"
        c_code = f"GB-ENG-ENG-{label}-COURSE"
        nodes.append(make_node(code=g_code, name=local, node_type="grade" if "–" not in gl else "keystage", grade_number=yr, grade_level=gl, local_grade_label=local, education_stage=stage, platform_subject_code="ENG"))
        nodes.append(make_node(code=c_code, name=f"English — {local}", node_type="course", parent_code=g_code, grade_number=yr, grade_level=gl, local_grade_label=local, course_code=f"NC-ENG-{label}", education_stage=stage, platform_subject_code="ENG"))
        parse_uk_strands_and_objectives(
            short_prefix=f"GB-ENG-ENG-{label}",
            course_code=c_code,
            grade_number=yr,
            grade_level=gl,
            local_label=local,
            text=join_pages(pdf_file, s_p, e_p),
            strand_headings=prim_strands,
            nodes=nodes,
        )

    sec_strands = ["Reading", "Writing", "Grammar and vocabulary", "Spoken English"]
    for label, yr, gl, local, stage, s_p, e_p in [
        ("KS3", 7, "Years 7–9", "Key Stage 3 (Years 7–9)", "lower_secondary", 15, 17),
        ("KS4", 10, "Years 10–11", "Key Stage 4 / GCSE (Years 10–11)", "upper_secondary", 18, 20),
    ]:
        g_code = f"GB-ENG-ENG-{label}"
        c_code = f"GB-ENG-ENG-{label}-COURSE"
        nodes.append(make_node(code=g_code, name=local, node_type="keystage", grade_number=yr, grade_level=gl, local_grade_label=local, education_stage=stage, platform_subject_code="ENG"))
        nodes.append(make_node(code=c_code, name=f"English — {local}", node_type="course", parent_code=g_code, grade_number=yr, grade_level=gl, local_grade_label=local, course_code=f"NC-ENG-{label}", education_stage=stage, platform_subject_code="ENG"))
        parse_uk_strands_and_objectives(
            short_prefix=f"GB-ENG-ENG-{label}",
            course_code=c_code,
            grade_number=yr,
            grade_level=gl,
            local_label=local,
            text=join_pages(SECONDARY_PDF, s_p, e_p),
            strand_headings=sec_strands,
            nodes=nodes,
        )
    write_profile(profile)


def extract_uk_foundation_subjects() -> None:
    """Extracts every other UK National Curriculum subject matched to platform_subjects."""
    specs = [
        ("GB-ENG-NC-ART", "Art and Design", "ART", [(PRIMARY_PDF, 176, 177, "KS1-2", 1, "Years 1–6", "primary"), (SECONDARY_PDF, 80, 81, "KS3", 7, "Years 7–9", "lower_secondary")]),
        ("GB-ENG-NC-CSC", "Computing", "CSC", [(PRIMARY_PDF, 178, 179, "KS1-2", 1, "Years 1–6", "primary"), (SECONDARY_PDF, 85, 87, "KS3-4", 7, "Years 7–11", "lower_secondary")]),
        ("GB-ENG-NC-CVE", "Citizenship (Civic Education)", "CVE", [(SECONDARY_PDF, 82, 84, "KS3-4", 7, "Years 7–11", "lower_secondary")]),
        ("GB-ENG-NC-GEO", "Geography", "GEO", [(PRIMARY_PDF, 184, 187, "KS1-2", 1, "Years 1–6", "primary"), (SECONDARY_PDF, 91, 93, "KS3", 7, "Years 7–9", "lower_secondary")]),
        ("GB-ENG-NC-HIS", "History", "HIS", [(PRIMARY_PDF, 188, 192, "KS1-2", 1, "Years 1–6", "primary"), (SECONDARY_PDF, 94, 97, "KS3", 7, "Years 7–9", "lower_secondary")]),
        ("GB-ENG-NC-MUS", "Music", "MUS", [(PRIMARY_PDF, 196, 197, "KS1-2", 1, "Years 1–6", "primary"), (SECONDARY_PDF, 101, 102, "KS3", 7, "Years 7–9", "lower_secondary")]),
        ("GB-ENG-NC-PHE", "Physical Education", "PHE", [(PRIMARY_PDF, 198, 201, "KS1-2", 1, "Years 1–6", "primary"), (SECONDARY_PDF, 103, 105, "KS3-4", 7, "Years 7–11", "lower_secondary")]),
    ]
    for short_code, title, subj_code, sections in specs:
        profile = build_profile_base(
            short_code=short_code,
            name=f"National Curriculum in England: {title}",
            description=f"DfE statutory programme of study for {title} mapped to platform subject {subj_code}.",
            version="DfE 2013/2014",
        )
        nodes = profile["nodes"]
        for pdf_file, s_p, e_p, ks_tag, yr, gl, stage in sections:
            ks_code = f"{short_code}-{ks_tag}"
            c_code = f"{ks_code}-COURSE"
            nodes.append(
                make_node(
                    code=ks_code,
                    name=f"{ks_tag} ({gl})",
                    node_type="keystage",
                    grade_number=yr,
                    grade_level=gl,
                    local_grade_label=f"{ks_tag} ({gl})",
                    education_stage=stage,
                    platform_subject_code=subj_code,
                )
            )
            nodes.append(
                make_node(
                    code=c_code,
                    name=f"{title} — {ks_tag}",
                    node_type="course",
                    parent_code=ks_code,
                    grade_number=yr,
                    grade_level=gl,
                    local_grade_label=f"{ks_tag} ({gl})",
                    course_code=f"NC-{subj_code}-{ks_tag}",
                    education_stage=stage,
                    platform_subject_code=subj_code,
                )
            )
            body = join_pages(pdf_file, s_p, e_p)
            bullets = extract_bullet_items(body, max_items=35)
            strand_code = f"{ks_code}-CONTENT"
            nodes.append(
                make_node(
                    code=strand_code,
                    name="Subject content",
                    node_type="strand",
                    parent_code=c_code,
                    grade_number=yr,
                    grade_level=gl,
                    local_grade_label=f"{ks_tag} ({gl})",
                    education_stage=stage,
                    platform_subject_code=subj_code,
                )
            )
            for idx, b in enumerate(bullets, 1):
                nodes.append(
                    make_node(
                        code=f"{strand_code}.{idx}",
                        name=truncate(b, 140),
                        node_type="learning_objective",
                        parent_code=strand_code,
                        grade_number=yr,
                        grade_level=gl,
                        local_grade_label=f"{ks_tag} ({gl})",
                        education_stage=stage,
                        description=b,
                    )
                )
        write_profile(profile)


def main() -> None:
    extract_uk_math()
    extract_uk_science()
    extract_uk_english()
    extract_uk_foundation_subjects()


if __name__ == "__main__":
    main()
