#!/usr/bin/env python3
import json
import re
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
JSON_PATH = ROOT / "scripts" / "ns2027.json"
TODD_PATH = ROOT / "scripts" / "compare_todd_roster.txt"


def norm(s: str) -> str:
    s = s.strip()
    s = unicodedata.normalize("NFKD", s)
    s = "".join(c for c in s if not unicodedata.combining(c))
    for ch in ("'", "'", "`", "´"):
        s = s.replace(ch, "'")
    s = re.sub(r"[^a-zA-Z0-9' \-]", " ", s)
    s = re.sub(r"\s+", " ", s).strip().lower()
    s = s.replace(" - ", "-")
    return s


def load_db() -> list[str]:
    raw = JSON_PATH.read_text()
    idx = raw.find('{\n  "boundary"')
    if idx < 0:
        idx = raw.find("{")
    end = raw.rfind("}")
    data = json.loads(raw[idx : end + 1])
    return [r["name"] for r in data["rows"]]


def load_todd() -> list[str]:
    return [ln.strip() for ln in TODD_PATH.read_text().splitlines() if ln.strip()]


def fuzzy_match(todd_name: str, db_by_norm: dict) -> str:
    tk = norm(todd_name)
    if tk in db_by_norm:
        return db_by_norm[tk]
    parts = tk.split()
    if len(parts) < 2:
        return None
    first, last = parts[0], parts[-1]
    for dk, orig in db_by_norm.items():
        dp = dk.split()
        if len(dp) >= 2 and dp[0] == first and dp[-1] == last:
            return orig
    return None


def main() -> None:
    db_names = load_db()
    todd = load_todd()
    db_by_norm = {norm(n): n for n in db_names}

    missing_in_db = []
    matched_db = set()
    for t in todd:
        m = fuzzy_match(t, db_by_norm)
        if m:
            matched_db.add(m)
        else:
            missing_in_db.append(t)

    extra_in_db = [n for n in db_names if n not in matched_db]

    print(f"Todd list: {len(todd)}")
    print(f"Nest DB 2027 active: {len(db_names)}")
    print(f"Matched: {len(matched_db)}")
    print(f"On Todd list, not in DB: {len(missing_in_db)}")
    print(f"In DB, not on Todd list: {len(extra_in_db)}")
    if missing_in_db:
        print("\n--- ON TODD LIST, NOT IN DB ---")
        for x in missing_in_db:
            print(x)
    if extra_in_db:
        print("\n--- IN DB 2027, NOT ON TODD LIST ---")
        for x in extra_in_db:
            print(x)


if __name__ == "__main__":
    main()