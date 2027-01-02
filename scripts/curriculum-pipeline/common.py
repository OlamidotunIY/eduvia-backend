"""Shared helpers for Eduvia's source-backed curriculum extraction pipeline."""
from __future__ import annotations

import hashlib
import json
import os
import re
from typing import Any

RESOURCES_DIR = r"f:\Projects\Eduvia\resources\curriculums"
BACKEND_DIR = r"f:\Projects\Eduvia\eduvia-backend"
GENERATED_DIR = os.path.join(
    BACKEND_DIR,
    "src",
    "modules",
    "curriculum",
    "infrastructure",
    "seeding",
    "catalog",
    "generated",
)
MANIFEST_PATH = os.path.join(
    BACKEND_DIR,
    "src",
    "modules",
    "curriculum",
    "infrastructure",
    "seeding",
    "catalog",
    "manifest",
    "curriculum-manifest.json",
)

# Must match seed-helpers.ts CURRICULUM_UUID_NAMESPACE byte-for-byte.
CURRICULUM_UUID_NAMESPACE = "8b51d7e0-2a6e-4f0b-9d1a-5d22e90f8d01"


def deterministic_uuid_v7(name: str, namespace: str = CURRICULUM_UUID_NAMESPACE) -> str:
    ns_bytes = bytes.fromhex(namespace.replace("-", ""))
    digest = bytearray(hashlib.sha256(ns_bytes + name.encode("utf-8")).digest())
    digest[6] = (digest[6] & 0x0F) | 0x70
    digest[8] = (digest[8] & 0x3F) | 0x80
    h = bytes(digest[:16]).hex()
    return f"{h[0:8]}-{h[8:12]}-{h[12:16]}-{h[16:20]}-{h[20:32]}"


def deterministic_profile_id(short_code: str) -> str:
    return deterministic_uuid_v7(f"profile:{short_code.strip().upper()}")


def deterministic_node_id(short_code: str, node_code: str) -> str:
    return deterministic_uuid_v7(f"node:{short_code.strip().upper()}:{node_code.strip()}")


def year_label(grade_number: int | None) -> str | None:
    if grade_number is None:
        return None
    if grade_number == 0:
        return "Kindergarten"
    return f"Year {grade_number}"


def education_stage_for_year(grade_number: int | None) -> str | None:
    if grade_number is None:
        return None
    if grade_number <= 6:
        return "primary"
    if grade_number <= 9:
        return "lower_secondary"
    return "upper_secondary"


def clean_text(text: str | None) -> str:
    if not text:
        return ""
    text = text.replace("\u00a0", " ").replace("\uf0a7", "•").replace("\u2022", "•").replace("\uf0b7", "•")
    text = text.replace("\u2013", "–").replace("\u2014", "—").replace("\u037e", ";")
    text = re.sub(r"\s+", " ", text).strip()
    return text


def slug_code(text: str, max_len: int = 24) -> str:
    s = re.sub(r"[^A-Za-z0-9]+", "-", text).strip("-").upper()
    return s[:max_len].strip("-") or "ITEM"


def truncate(text: str, max_len: int) -> str:
    text = clean_text(text)
    if len(text) <= max_len:
        return text
    return text[: max_len - 1].rstrip(" ,;:-") + "…"


def make_node(
    *,
    code: str,
    name: str,
    node_type: str,
    parent_code: str | None = None,
    grade_number: int | None = None,
    grade_level: str | None = None,
    local_grade_label: str | None = None,
    course_code: str | None = None,
    stream: str | None = None,
    education_stage: str | None = None,
    description: str | None = None,
    platform_subject_code: str | None = None,
) -> dict[str, Any]:
    node: dict[str, Any] = {
        "code": code.strip(),
        "name": truncate(name, 300),
        "nodeType": node_type,
    }
    if parent_code:
        node["parentCode"] = parent_code.strip()
    if grade_number is not None:
        node["gradeNumber"] = grade_number
    gl = grade_level if grade_level is not None else year_label(grade_number)
    if gl:
        node["gradeLevel"] = truncate(gl, 64)
    if local_grade_label:
        node["localGradeLabel"] = truncate(local_grade_label, 80)
    if course_code:
        node["courseCode"] = course_code.strip()
    if stream:
        node["stream"] = stream.strip()
    es = education_stage if education_stage is not None else education_stage_for_year(grade_number)
    if es:
        node["educationStage"] = es
    if description:
        node["description"] = clean_text(description)
    if platform_subject_code:
        node["platformSubjectCode"] = platform_subject_code.strip().upper()
    return node


def dedupe_and_order_nodes(nodes: list[dict[str, Any]]) -> list[dict[str, Any]]:
    seen: set[str] = set()
    out: list[dict[str, Any]] = []
    for n in nodes:
        code = n["code"]
        if code in seen:
            continue
        seen.add(code)
        out.append(n)
    return out


def write_profile(profile: dict[str, Any]) -> str:
    os.makedirs(GENERATED_DIR, exist_ok=True)
    profile["nodes"] = dedupe_and_order_nodes(profile["nodes"])
    filename = f"{profile['shortCode'].lower()}.json"
    out_path = os.path.join(GENERATED_DIR, filename)
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(profile, f, indent=2, ensure_ascii=False)
    print(f"WROTE {out_path} ({len(profile['nodes'])} nodes)")
    return out_path


def pdf_path(filename: str) -> str:
    return os.path.join(RESOURCES_DIR, filename)


def extract_bullet_items(raw_text: str, min_len: int = 16, max_items: int = 60) -> list[str]:
    """Splits statutory requirement bullets from a PDF section cleanly."""
    text = raw_text.replace("\uf0a7", "\n• ").replace("\uf0b7", "\n• ").replace("\u2022", "\n• ")
    # Normalize PDF running headers/footers / page numbers
    lines = []
    for line in text.splitlines():
        l = line.strip()
        if not l:
            continue
        if re.fullmatch(r"\d{1,3}", l):
            continue
        if re.match(r"^(Science|Mathematics|English|Computing|History|Geography|Art and design|Music|Physical education|Citizenship)\s*$", l, re.I):
            continue
        if re.match(r"^(Statutory requirements|Notes and guidance|Pupils should be taught to:?)\s*$", l, re.I):
            continue
        lines.append(l)

    joined = "\n".join(lines)
    chunks: list[str] = []
    if "•" in joined:
        for part in joined.split("•"):
            c = clean_text(part)
            if len(c) >= min_len:
                chunks.append(c)
    else:
        buf = ""
        for l in lines:
            if buf and (l.endswith(".") or l.endswith(";")) and len(buf) > 40:
                buf = f"{buf} {l}"
                chunks.append(clean_text(buf))
                buf = ""
            elif len(l) >= min_len and (l[0].isupper() or l[0].isdigit()):
                if len(buf) >= min_len:
                    chunks.append(clean_text(buf))
                buf = l
            else:
                buf = f"{buf} {l}".strip()
        if len(buf) >= min_len:
            chunks.append(clean_text(buf))

    # Dedupe & cap noise
    out: list[str] = []
    seen: set[str] = set()
    for c in chunks:
        c = re.sub(r"Notes and guidance.*$", "", c, flags=re.I).strip()
        c = re.sub(r"\s*\[.*?\]\s*", " ", c).strip()
        c = truncate(c, 500)
        if len(c) < min_len:
            continue
        # Stop before massive appendix/glossary prose
        key = c.lower()[:80]
        if key in seen:
            continue
        seen.add(key)
        out.append(c)
        if len(out) >= max_items:
            break
    return out
