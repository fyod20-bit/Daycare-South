"""Create the regional search index from a local CBS 2025 workbook (see REGIONS.md)."""

import argparse
from collections import defaultdict
from hashlib import sha256
import json
from pathlib import Path
import re

from openpyxl import load_workbook

BASE = Path(__file__).resolve().parents[1]
SOURCE = "https://www.cbs.gov.il/he/publications/doclib/2019/ishuvim/bycode2025.xlsx"
WORKBOOK_SHA = "f7b3409af6631baaf40020aa1530c3dab2bea73ffb49fc86877d9d32ef68ca8c"


def read(file):
    return json.loads((BASE / file).read_text(encoding="utf-8"))


def key(value):
    # Keep lexical differences, including suffixes such as (מושב) and (כפר נוער).
    return re.sub(r"[^א-ת0-9]", "", value)


def build(workbook):
    if sha256(workbook.read_bytes()).hexdigest() != WORKBOOK_SHA:
        raise ValueError("Changed workbook. Review names, codes and exceptions before updating.")
    book = load_workbook(workbook, read_only=True, data_only=True)
    try:
        sheet = book["קובץ יישובים 2025"]
        it = sheet.values
        fields = next(it)
        data = [dict(zip(fields, row)) for row in it if row[0]]
    finally:
        book.close()

    names = defaultdict(dict)
    districts = defaultdict(set)
    councils = defaultdict(set)
    for row in data:
        names[key(row["שם יישוב"])][row["סמל יישוב"]] = row
        pair = (row["שם מחוז"].removeprefix("אזור "), row["שם נפה"])
        districts[row["סמל נפה"]].add(pair)
        if row["סמל סוג רשות מקומית"] == 3:
            councils[row["שם רשות מקומית"]].add(pair)

    aliases = defaultdict(set)
    for alias, town in read("towns.json")["aliases"].items():
        if key(alias):
            aliases[town].add(key(alias))
    aliases["שער השומרון"].add(key("שער שומרון"))  # CBS 3826

    # Exceptions use official source records quoted by ID in REGIONS.md.
    if districts[77] != {("יהודה ושומרון", "חברון")}:
        raise ValueError("Check PIBA locality 3400 against CBS subdistrict 77.")
    if councils["מרחבים"] != {("הדרום", "באר שבע")}:
        raise ValueError("Check the planning area of ADI Negev.")
    special = {
        "חברון": [*next(iter(districts[77])), None],
        "עלה נגב": [*next(iter(councils["מרחבים"])), "מרחבים"],
    }
    towns = {d["city"] for d in read("snapshot.json") + read("supplement.json")}
    by_town = {}
    codes = {}
    for town in sorted(towns):
        matches = names[key(town)].copy()
        if not matches:
            for alias in aliases[town]:
                matches.update(names[alias])
        if not matches and town in special:
            by_town[town] = special[town]
            continue
        if len(matches) != 1:
            raise ValueError(f"Review locality {town!r}, candidate codes {list(matches)}")
        code, row = next(iter(matches.items()))
        if code in codes:
            raise ValueError(f"Shared locality code {code} for {codes[code]!r} and {town!r}")
        codes[code] = town
        council = row["שם רשות מקומית"] if row["סמל סוג רשות מקומית"] == 3 else None
        if code == 1287 and row["שם יישוב"] == "שני":
            # PIBA council field, confirmed by the regional council's own site.
            council = "הר חברון"
        by_town[town] = [row["שם מחוז"].removeprefix("אזור "), row["שם נפה"], council]
    return {"asOf": "2025", "source": SOURCE, "byTown": by_town}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("workbook", type=Path)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    result = build(args.workbook)
    if args.check:
        if read("regions.json") != result:
            raise SystemExit("Region index is out of date")
    else:
        text = json.dumps(result, ensure_ascii=False, separators=(",", ":"))
        (BASE / "regions.json").write_text(text + "\n", encoding="utf-8")
    rows = result["byTown"].values()
    print(len(rows), "towns. Districts, subdistricts, councils:",
          [len({row[i] for row in rows if row[i]}) for i in range(3)])


if __name__ == "__main__":
    main()
