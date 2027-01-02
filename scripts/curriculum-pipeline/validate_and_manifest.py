"""Validates all generated curriculum JSON profiles and writes curriculum-manifest.json
for Phase 3 (Topic-Based Textbook Question Extraction) and Phase 4 (Lesson Guides).
"""
from __future__ import annotations

import datetime as dt
import glob
import json
import os
import re
from typing import Any

from common import (
    BACKEND_DIR,
    GENERATED_DIR,
    MANIFEST_PATH,
    deterministic_node_id,
    deterministic_profile_id,
)


def load_valid_platform_subject_codes() -> set[str]:
    catalog_path = os.path.join(BACKEND_DIR, "scripts", "data", "platform-subjects.catalog.ts")
    with open(catalog_path, "r", encoding="utf-8") as f:
        txt = f.read()
    return set(re.findall(r"shortCode:\s*'([^']+)'", txt))


def main() -> None:
    valid_subjects = load_valid_platform_subject_codes()
    json_files = sorted(glob.glob(os.path.join(GENERATED_DIR, "*.json")))
    if not json_files:
        raise SystemExit(f"No generated profile JSONs found in {GENERATED_DIR}")

    errors: list[str] = []
    manifest_profiles: list[dict[str, Any]] = []
    jurisdictions_by_country: dict[str, set[str]] = {}
    total_nodes = 0
    total_leaves = 0

    for path in json_files:
        with open(path, "r", encoding="utf-8") as f:
            profile = json.load(f)

        short_code = profile["shortCode"]
        country = profile["countryCode"]
        jurisdiction = profile["jurisdictionCode"]
        curriculum_id = deterministic_profile_id(short_code)

        jurisdictions_by_country.setdefault(country, set()).add(jurisdiction)

        seen_codes: set[str] = set()
        meta_by_code: dict[str, dict[str, Any]] = {}
        manifest_nodes: list[dict[str, Any]] = []

        for node in profile["nodes"]:
            code = node["code"]
            if code in seen_codes:
                errors.append(f"{short_code}: duplicate node code {code}")
                continue
            seen_codes.add(code)

            name = node.get("name", "")
            if not name.strip():
                errors.append(f"{short_code}:{code}: empty name")
            if len(name) > 300:
                errors.append(f"{short_code}:{code}: name exceeds 300 chars ({len(name)})")

            subj = node.get("platformSubjectCode")
            if subj and subj not in valid_subjects:
                errors.append(f"{short_code}:{code}: unknown platformSubjectCode '{subj}'")

            gn = node.get("gradeNumber")
            if gn is not None and not (0 <= gn <= 13):
                errors.append(f"{short_code}:{code}: gradeNumber {gn} outside 0..13")

            nid = deterministic_node_id(short_code, code)
            parent_code = node.get("parentCode")
            if parent_code:
                parent_meta = meta_by_code.get(parent_code)
                if not parent_meta:
                    errors.append(f"{short_code}:{code}: missing parentCode '{parent_code}'")
                    continue
                node_path = f"{parent_meta['path']}{nid}/"
                depth = parent_meta["depth"] + 1
                course_code = node.get("courseCode") or parent_meta.get("courseCode")
                strand_code = code if node["nodeType"] == "strand" else parent_meta.get("strandCode")
                strand_name = name if node["nodeType"] == "strand" else parent_meta.get("strandName")
                grade_number = gn if gn is not None else parent_meta.get("gradeNumber")
                grade_level = node.get("gradeLevel") or parent_meta.get("gradeLevel")
                local_label = node.get("localGradeLabel") or parent_meta.get("localGradeLabel")
                stream = node.get("stream") or parent_meta.get("stream")
                eff_subject = subj or parent_meta.get("platformSubjectCode")
            else:
                node_path = f"/{nid}/"
                depth = 0
                course_code = node.get("courseCode")
                strand_code = code if node["nodeType"] == "strand" else None
                strand_name = name if node["nodeType"] == "strand" else None
                grade_number = gn
                grade_level = node.get("gradeLevel")
                local_label = node.get("localGradeLabel")
                stream = node.get("stream")
                eff_subject = subj

            if len(node_path) > 512:
                errors.append(f"{short_code}:{code}: path length {len(node_path)} > 512")

            is_leaf = node["nodeType"] == "learning_objective"
            entry = {
                "id": nid,
                "code": code,
                "nodeType": node["nodeType"],
                "name": name,
                "parentCode": parent_code,
                "depth": depth,
                "path": node_path,
                "isLeaf": is_leaf,
                "gradeNumber": grade_number,
                "gradeLevel": grade_level,
                "localGradeLabel": local_label,
                "courseCode": course_code,
                "stream": stream,
                "strandCode": strand_code,
                "strandName": strand_name,
                "platformSubjectCode": eff_subject,
            }
            meta_by_code[code] = entry
            manifest_nodes.append(entry)
            total_nodes += 1
            if is_leaf:
                total_leaves += 1

        manifest_profiles.append(
            {
                "shortCode": short_code,
                "curriculumId": curriculum_id,
                "name": profile["name"],
                "countryCode": country,
                "jurisdictionCode": jurisdiction,
                "authority": profile["authority"],
                "version": profile["version"],
                "nodeCount": len(manifest_nodes),
                "leafCount": sum(1 for n in manifest_nodes if n["isLeaf"]),
                "nodes": manifest_nodes,
            }
        )

    if errors:
        print(f"VALIDATION FAILED ({len(errors)} errors):")
        for e in errors[:40]:
            print("  -", e)
        raise SystemExit(1)

    os.makedirs(os.path.dirname(MANIFEST_PATH), exist_ok=True)
    manifest = {
        "generatedAt": dt.datetime.now(dt.timezone.utc).isoformat(),
        "supportedJurisdictions": {
            c: sorted(js) for c, js in sorted(jurisdictions_by_country.items())
        },
        "summary": {
            "profileCount": len(manifest_profiles),
            "totalNodes": total_nodes,
            "totalLearningObjectives": total_leaves,
        },
        "profiles": manifest_profiles,
    }
    with open(MANIFEST_PATH, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2, ensure_ascii=False)

    print(
        f"VALIDATED OK: {len(manifest_profiles)} profiles, {total_nodes} nodes, "
        f"{total_leaves} learning objectives -> {MANIFEST_PATH}"
    )
    for p in manifest_profiles:
        print(
            f"  - {p['shortCode']:18s} ({p['jurisdictionCode']:6s}) | "
            f"{p['nodeCount']:4d} nodes ({p['leafCount']:4d} objectives)"
        )


if __name__ == "__main__":
    main()
