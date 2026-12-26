"""Build data/states_2022.csv from the India TB Report 2023 PDF: finding and curing, one year earlier.

Usage: python tools/extract_tb_report_2023.py TB-Report-2023.pdf     (needs pdftotext)
Source: India TB Report 2023, Central TB Division: tables 1.2 (notification) and 3.3 (treatment outcome).
States appear in a fixed order and long names wrap, so rows are matched by order and checked against the INDIA row.
"""
import csv
import re
import subprocess
import sys
from pathlib import Path

from extract_tb_report import STATES

COLUMNS = {
    "notif_target_private": ((213, 214), 1),
    "notif_target": ((213, 214), 2),
    "notified_private": ((213, 214), 4),
    "notified": ((213, 214), 5),
    "outcome_cohort": ((251, 252), 0),
    "treated_successfully": ((251, 252), 2),
    "died": ((251, 252), 3),
    "lost_to_follow_up": ((251, 252), 4),
}


def rows(pages, numbers):
    found = []
    for number in numbers:
        for line in pages[number - 1].split("\n"):
            cells = re.findall(r"(?<![\w.])\d+(?:\.\d+)?(?![\w.])", re.sub(r"\([^)]*\)", " ", line))
            if len(cells) >= 8:
                found.append(cells)
    return found


def main(pdf):
    text = subprocess.run(["pdftotext", "-layout", pdf, "-"], capture_output=True, check=True).stdout.decode("utf-8")
    pages = text.split("\f")
    table = {name: {} for name in [*STATES, "INDIA"]}
    for column, (numbers, position) in COLUMNS.items():
        found = rows(pages, numbers)
        if len(found) != len(table):
            raise SystemExit(f"{column}: found {len(found)} rows, expected {len(table)}. The page layout is not the one this script knows.")
        for name, cells in zip(table, found):
            table[name][column] = int(cells[position])
        total = sum(table[s][column] for s in STATES)
        if total != table["INDIA"][column]:
            print(f"{column}: states add up to {total:,}, the INDIA row says {table['INDIA'][column]:,}")

    out = Path(__file__).parent.parent / "data" / "states_2022.csv"
    with out.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=["state", *COLUMNS])
        writer.writeheader()
        for name, row in table.items():
            writer.writerow({"state": name, **row})


if __name__ == "__main__":
    main(sys.argv[1])
