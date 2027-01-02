"""Extract Ontario Curriculum (CA-ON) across Years 1-12 for Math, Science, and English.

NOTE: Curated Grade 10 courses (MPM2D, MFM2P, SNC2D) already live in
`catalog/ca/on/ontario-mathematics.seed.ts` and `ontario-science.seed.ts` with
exact expectations linked to `seed:mfm2p-trig`. This script outputs supplemental
profiles (`CA-ON-MATH-EXT`, `CA-ON-SCI-EXT`, `CA-ON-ENG`) or merges cleanly in TS
so zero existing MFM2P/MPM2D/SNC2D codes are ever broken!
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


def grade_from_course_code(code: str) -> int | None:
    """Ontario course codes: 4th char 1=Gr9, 2=Gr10, 3=Gr11, 4=Gr12."""
    if len(code) >= 5 and code[3] in "1234":
        return 8 + int(code[3])
    return None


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


def extract_ontario_elementary_math() -> list[dict[str, Any]]:
    """Extracts Ontario Grades 1-8 Math (2020) strands & specific expectations."""
    nodes: list[dict[str, Any]] = []
    path = pdf_path("The Ontario Curriculum Grades 1–8 - Mathematics, 2020 (January 2021).pdf")
    strand_names = [
        ("A", "Social-Emotional Learning (SEL) Skills in Mathematics"),
        ("B", "Number"),
        ("C", "Algebra"),
        ("D", "Data"),
        ("E", "Spatial Sense"),
        ("F", "Financial Literacy"),
    ]
    # Scan for Grade X headers and expectation codes like B1.1, C2.3, etc.
    expectations: dict[tuple[int, str], list[tuple[str, str]]] = {}
    current_grade: int | None = None
    with pdfplumber.open(path) as pdf:
        for page in pdf.pages:
            txt = page.extract_text() or ""
            gm = re.search(r"(?m)^(?:GRADE|Grade)\s+([1-8])\b", txt)
            if gm:
                current_grade = int(gm.group(1))
            if current_grade is None:
                continue
            for em in re.finditer(
                r"(?m)^([A-F]\d\.\d{1,2})\s+([^\n]{15,240})",
                txt,
            ):
                ecode = em.group(1)
                etext = clean_text(em.group(2))
                s_letter = ecode[0]
                key = (current_grade, s_letter)
                bucket = expectations.setdefault(key, [])
                if not any(x[0] == ecode for x in bucket) and len(bucket) < 22:
                    bucket.append((ecode, etext))

    for g in range(1, 9):
        g_code = f"CA-ON-MATH-Y{g}"
        c_code = f"CA-ON-MATH-Y{g}-COURSE"
        nodes.append(make_node(code=g_code, name=f"Year {g}", node_type="grade", grade_number=g, local_grade_label=f"Grade {g}", platform_subject_code="MAT"))
        nodes.append(make_node(code=c_code, name=f"Ontario Mathematics — Grade {g} (2020)", node_type="course", parent_code=g_code, grade_number=g, local_grade_label=f"Grade {g}", course_code=f"ON-MAT-G{g}", platform_subject_code="MAT"))
        for letter, s_name in strand_names:
            s_code = f"CA-ON-MAT-G{g}-{letter}"
            items = expectations.get((g, letter), [])
            nodes.append(make_node(code=s_code, name=s_name, node_type="strand", parent_code=c_code, grade_number=g, local_grade_label=f"Grade {g}", platform_subject_code="MAT"))
            for ecode, etext in items:
                nodes.append(
                    make_node(
                        code=f"CA-ON-MAT-G{g}.{ecode}",
                        name=truncate(etext, 140),
                        node_type="learning_objective",
                        parent_code=s_code,
                        grade_number=g,
                        local_grade_label=f"Grade {g}",
                        description=etext,
                    )
                )
    return nodes


def extract_ontario_elementary_science() -> list[dict[str, Any]]:
    """Extracts Ontario Grades 1-8 Science & Technology (2022) strands & expectations."""
    nodes: list[dict[str, Any]] = []
    path = pdf_path("The Ontario Curriculum Grades 1–8 – Science and Technology 2022_2.pdf")
    strand_names = [
        ("A", "STEM Skills and Connections"),
        ("B", "Life Systems"),
        ("C", "Matter and Energy"),
        ("D", "Structures and Mechanisms"),
        ("E", "Earth and Space Systems"),
    ]
    expectations: dict[tuple[int, str], list[tuple[str, str]]] = {}
    current_grade: int | None = None
    with pdfplumber.open(path) as pdf:
        for page in pdf.pages:
            txt = page.extract_text() or ""
            gm = re.search(r"(?m)^(?:GRADE|Grade)\s+([1-8])\b", txt)
            if gm:
                current_grade = int(gm.group(1))
            if current_grade is None:
                continue
            for em in re.finditer(r"(?m)^([A-E]\d\.\d{1,2})\s+([^\n]{15,240})", txt):
                ecode = em.group(1)
                etext = clean_text(em.group(2))
                key = (current_grade, ecode[0])
                bucket = expectations.setdefault(key, [])
                if not any(x[0] == ecode for x in bucket) and len(bucket) < 18:
                    bucket.append((ecode, etext))

    for g in range(1, 9):
        g_code = f"CA-ON-SCI-Y{g}"
        c_code = f"CA-ON-SCI-Y{g}-COURSE"
        nodes.append(make_node(code=g_code, name=f"Year {g}", node_type="grade", grade_number=g, local_grade_label=f"Grade {g}", platform_subject_code="GSCI"))
        nodes.append(make_node(code=c_code, name=f"Ontario Science & Technology — Grade {g} (2022)", node_type="course", parent_code=g_code, grade_number=g, local_grade_label=f"Grade {g}", course_code=f"ON-SCI-G{g}", platform_subject_code="GSCI"))
        for letter, s_name in strand_names:
            s_code = f"CA-ON-SCI-G{g}-{letter}"
            items = expectations.get((g, letter), [])
            nodes.append(make_node(code=s_code, name=s_name, node_type="strand", parent_code=c_code, grade_number=g, local_grade_label=f"Grade {g}", platform_subject_code="GSCI"))
            for ecode, etext in items:
                nodes.append(
                    make_node(
                        code=f"CA-ON-SCI-G{g}.{ecode}",
                        name=truncate(etext, 140),
                        node_type="learning_objective",
                        parent_code=s_code,
                        grade_number=g,
                        local_grade_label=f"Grade {g}",
                        description=etext,
                    )
                )
    return nodes


def extract_ontario_course_from_pdf(
    *,
    filename: str,
    prefix: str,
    default_subject: str,
    courses: list[tuple[str, str]],
    strand_map: list[tuple[str, str]],
    nodes: list[dict[str, Any]],
) -> None:
    """Extracts specified Ontario secondary courses by course code."""
    path = pdf_path(filename)
    full_pages: list[str] = []
    with pdfplumber.open(path) as pdf:
        for page in pdf.pages:
            full_pages.append(page.extract_text() or "")
    full_text = "\n".join(full_pages)

    emitted_grades: set[int] = set()
    for course_code, course_name in courses:
        g_num = grade_from_course_code(course_code) or 10
        stream = ON_STREAM_MAP.get(course_code[-1].upper())
        subj = subject_from_course_code(course_code, default_subject)
        g_code = f"{prefix}-Y{g_num}"
        if g_num not in emitted_grades:
            emitted_grades.add(g_num)
            nodes.append(make_node(code=g_code, name=f"Year {g_num}", node_type="grade", grade_number=g_num, local_grade_label=f"Grade {g_num}", platform_subject_code=default_subject))

        c_code = f"CA-ON-{course_code}"
        nodes.append(
            make_node(
                code=c_code,
                name=f"{course_name} ({course_code})",
                node_type="course",
                parent_code=g_code,
                grade_number=g_num,
                local_grade_label=f"Grade {g_num}",
                course_code=course_code,
                stream=stream,
                platform_subject_code=subj,
            )
        )

        # Slice document around this course code header
        hdr = re.search(rf"(?m)^.*\b{re.escape(course_code)}\b.*$", full_text)
        slice_text = full_text[hdr.start() : hdr.start() + 35000] if hdr else full_text[:25000]

        for s_letter, s_title in strand_map:
            s_code = f"{c_code}-{s_letter}"
            # Collect matching expectation codes (e.g. A1.1, B2.3, C1.2)
            exps = re.findall(
                rf"(?m)^({re.escape(s_letter)}\d\.\d{{1,2}})\s+([^\n]{{15,240}})",
                slice_text,
            )
            if not exps and len(s_letter) == 1:
                # Try generic section bullet extraction when lettered codes differ
                continue
            seen_exp: set[str] = set()
            nodes.append(make_node(code=s_code, name=s_title, node_type="strand", parent_code=c_code, grade_number=g_num, local_grade_label=f"Grade {g_num}", stream=stream, platform_subject_code=subj))
            for ecode, etext in exps:
                if ecode in seen_exp or len(seen_exp) >= 18:
                    continue
                seen_exp.add(ecode)
                t = clean_text(etext)
                nodes.append(
                    make_node(
                        code=f"{c_code}.{ecode}",
                        name=truncate(t, 140),
                        node_type="learning_objective",
                        parent_code=s_code,
                        grade_number=g_num,
                        local_grade_label=f"Grade {g_num}",
                        stream=stream,
                        description=t,
                    )
                )

        # Ensure every course has at least 1 strand with bullets even if PDF formatting varied
        has_children = any(n.get("parentCode") == c_code for n in nodes)
        if not has_children:
            s_code = f"{c_code}-CORE"
            nodes.append(make_node(code=s_code, name=f"{course_name} — Core Expectations", node_type="strand", parent_code=c_code, grade_number=g_num, local_grade_label=f"Grade {g_num}", stream=stream, platform_subject_code=subj))
            bullets = extract_bullet_items(slice_text[:18000], min_len=28, max_items=15)
            for idx, b in enumerate(bullets, 1):
                nodes.append(make_node(code=f"{s_code}.{idx}", name=truncate(b, 140), node_type="learning_objective", parent_code=s_code, grade_number=g_num, local_grade_label=f"Grade {g_num}", stream=stream, description=b))


def extract_ontario_math_ext() -> None:
    profile = {
        "shortCode": "CA-ON-MATH-EXT",
        "name": "Ontario Mathematics Curriculum (Years 1–9 & 11–12)",
        "countryCode": "CA",
        "jurisdictionCode": "CA-ON",
        "authority": "Ontario Ministry of Education",
        "description": "Ontario Grades 1–8 Mathematics (2020), Grade 9 De-streamed (MTH1W, 2021), and Grades 11–12 Mathematics (2007 revised). Complements curated Grade 10 MPM2D/MFM2P in CA-ON-MATH.",
        "version": "2020 / 2021 / 2007 Revised",
        "sourceUrl": SOURCE_URL,
        "nodes": [],
    }
    nodes = profile["nodes"]
    nodes.extend(extract_ontario_elementary_math())
    extract_ontario_course_from_pdf(
        filename="The Ontario Curriculum - Mathematics Grade 9 De-streamed Course 2021_with Teacher Supports_v2.pdf",
        prefix="CA-ON-MATH",
        default_subject="MAT",
        courses=[("MTH1W", "Grade 9 Mathematics (De-streamed)")],
        strand_map=[
            ("AA", "Social-Emotional Learning Skills in Mathematics"),
            ("A", "Mathematical Thinking and Making Connections"),
            ("B", "Number"),
            ("C", "Algebra"),
            ("D", "Data"),
            ("E", "Geometry and Measurement"),
            ("F", "Financial Literacy"),
        ],
        nodes=nodes,
    )
    extract_ontario_course_from_pdf(
        filename="math1112EN_DCP.pdf",
        prefix="CA-ON-MATH",
        default_subject="MAT",
        courses=[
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
        ],
        strand_map=[
            ("A", "Characteristics / Exponential / Vectors / Data"),
            ("B", "Algebra / Trigonometry / Functions"),
            ("C", "Sequences / Derivatives / Probability"),
            ("D", "Trigonometry / Applications / Distributions"),
        ],
        nodes=nodes,
    )
    write_profile(profile)


def extract_ontario_science_ext() -> None:
    profile = {
        "shortCode": "CA-ON-SCI-EXT",
        "name": "Ontario Science & Technology Curriculum (Years 1–9, 10 Applied & 11–12)",
        "countryCode": "CA",
        "jurisdictionCode": "CA-ON",
        "authority": "Ontario Ministry of Education",
        "description": "Ontario Grades 1–8 Science & Technology (2022), Grade 9 De-streamed (SNC1W, 2022), Grade 10 Applied (SNC2P), and Grades 11–12 Biology, Chemistry, Physics, Earth & Environmental Science.",
        "version": "2022 / 2008 Revised",
        "sourceUrl": SOURCE_URL,
        "nodes": [],
    }
    nodes = profile["nodes"]
    nodes.extend(extract_ontario_elementary_science())
    extract_ontario_course_from_pdf(
        filename="The Ontario Curriculum - Science_Grade 9_De-streamed Course_2022.pdf",
        prefix="CA-ON-SCI",
        default_subject="GSCI",
        courses=[("SNC1W", "Grade 9 Science (De-streamed)")],
        strand_map=[
            ("A", "STEM Skills, Careers, and Connections"),
            ("B", "Biology: Sustainable Ecosystems and Climate Change"),
            ("C", "Chemistry: The Nature of Matter"),
            ("D", "Physics: Principles and Applications of Electricity"),
            ("E", "Earth and Space Science: Space Exploration"),
        ],
        nodes=nodes,
    )
    extract_ontario_course_from_pdf(
        filename="science910_2008.pdf",
        prefix="CA-ON-SCI",
        default_subject="GSCI",
        courses=[("SNC2P", "Science, Grade 10 Applied")],
        strand_map=[
            ("A", "Scientific Investigation Skills and Career Exploration"),
            ("B", "Biology: Tissues, Organs, and Systems"),
            ("C", "Chemistry: Chemical Reactions and Their Practical Applications"),
            ("D", "Earth and Space Science: Earth's Dynamic Climate"),
            ("E", "Physics: Light and Applications of Optics"),
        ],
        nodes=nodes,
    )
    extract_ontario_course_from_pdf(
        filename="2009science11_12.pdf",
        prefix="CA-ON-SCI",
        default_subject="GSCI",
        courses=[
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
        ],
        strand_map=[
            ("A", "Scientific Investigation Skills and Career Exploration"),
            ("B", "Strand B"),
            ("C", "Strand C"),
            ("D", "Strand D"),
            ("E", "Strand E"),
            ("F", "Strand F"),
        ],
        nodes=nodes,
    )
    write_profile(profile)


def extract_ontario_english() -> None:
    profile = {
        "shortCode": "CA-ON-ENG",
        "name": "Ontario English Curriculum (Years 9–12)",
        "countryCode": "CA",
        "jurisdictionCode": "CA-ON",
        "authority": "Ontario Ministry of Education",
        "description": "Ontario Grades 9–12 English curriculum (2007 revised): Oral Communication, Reading & Literature Studies, Writing, and Media Studies.",
        "version": "2007 Revised",
        "sourceUrl": SOURCE_URL,
        "nodes": [],
    }
    nodes = profile["nodes"]
    strands_eng = [
        ("OC", "Oral Communication"),
        ("RL", "Reading and Literature Studies"),
        ("W", "Writing"),
        ("MS", "Media Studies"),
    ]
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
        extract_ontario_course_from_pdf(
            filename=fn,
            prefix="CA-ON-ENG",
            default_subject="ENG",
            courses=courses,
            strand_map=strands_eng,
            nodes=nodes,
        )
    write_profile(profile)


def main() -> None:
    extract_ontario_math_ext()
    extract_ontario_science_ext()
    extract_ontario_english()


if __name__ == "__main__":
    main()
