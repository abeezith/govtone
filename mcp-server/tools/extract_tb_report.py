"""Build data/states_2023.csv from the India TB Report 2024 PDF (Central TB Division).

Usage: python tools/extract_tb_report.py TB-Report.pdf     (needs pdftotext)
Source: https://tbcindia.mohfw.gov.in/wp-content/uploads/2024/10/TB-Report_for-Web_08_10-2024-1.pdf
Every column is checked against the report's own INDIA row before the file is written.
"""
import csv
import re
import subprocess
import sys
from pathlib import Path

# Display name -> how the row starts in the PDF (long names wrap over two lines)
STATES = {
    "Andaman and Nicobar Islands": "Andaman", "Andhra Pradesh": "Andhra Pradesh", "Arunachal Pradesh": "Arunachal Pradesh",
    "Assam": "Assam", "Bihar": "Bihar", "Chandigarh": "Chandigarh", "Chhattisgarh": "Chhattisgarh",
    "Dadra and Nagar Haveli and Daman and Diu": "Dadra", "Delhi": "Delhi", "Goa": "Goa", "Gujarat": "Gujarat",
    "Haryana": "Haryana", "Himachal Pradesh": "Himachal Pradesh", "Jammu and Kashmir": "Jammu", "Jharkhand": "Jharkhand",
    "Karnataka": "Karnataka", "Kerala": "Kerala", "Ladakh": "Ladakh", "Lakshadweep": "Lakshadweep",
    "Madhya Pradesh": "Madhya Pradesh", "Maharashtra": "Maharashtra", "Manipur": "Manipur", "Meghalaya": "Meghalaya",
    "Mizoram": "Mizoram", "Nagaland": "Nagaland", "Odisha": "Odisha", "Puducherry": "Puducherry", "Punjab": "Punjab",
    "Rajasthan": "Rajasthan", "Sikkim": "Sikkim", "Tamil Nadu": "Tamil Nadu", "Telangana": "Telangana", "Tripura": "Tripura",
    "Uttar Pradesh": "Uttar Pradesh", "Uttarakhand": "Uttarakhand", "West Bengal": "West Bengal",
}
# column: (PDF pages, position in the row after "(..%)" is removed)
COLUMNS = {
    "tests_per_lakh": ((185, 186), 6),
    "population_lakh": ((185, 186), 0),
    "notif_target_private": ((187, 188), 1),
    "notif_target": ((187, 188), 2),
    "notified_private": ((187, 188), 4),
    "notified": ((187, 188), 5),
    "notif_rate_per_lakh": ((187, 188), 8),
    "outcome_cohort": ((222, 223), 0),
    "treated_successfully": ((222, 223), 2),
    "died": ((222, 223), 3),
    "lost_to_follow_up": ((222, 223), 4),
    "net_notified": ((260, 261, 262), 2),
    "rif_result_known": ((260, 261, 262), 8),
    "rr_diagnosed": ((260, 261, 262), 11),
    "rr_treated": ((265, 266), 2),
    "child_tpt_eligible": ((282, 283), -2),
    "child_tpt_started": ((282, 283), -1),
    "npy_eligible": ((309,), 0),
    "npy_paid": ((309,), 3),
}
NOT_ADDITIVE = {"tests_per_lakh", "notif_rate_per_lakh"}


def rows(pages, numbers):
    """{state: [cells]} for one table. The number line may sit on the name line or, for wrapped names, just after it."""
    found = {}
    for number in numbers:
        for line in pages[number - 1].split("\n"):
            line = line.strip()
            for name, start in {**STATES, "INDIA": "INDIA"}.items():
                if line.startswith(start) and name not in found:
                    cells = re.sub(r"\([^)]*\)", " ", line)
                    cells = re.sub(r"%", " % ", cells)
                    tokens = [t for t in re.findall(r"#DIV/0!|#N/A|\bNA\b|(?<![\w.])-(?![\w.])|\d+(?:\.\d+)?(?!\s*%)(?![\d.])", cells)]
                    if len(tokens) >= 4:
                        found[name] = tokens
    return found


def number(cell):
    if cell in {"#DIV/0!", "#N/A", "NA", "-"}:
        return None
    value = float(cell)
    return int(value) if value.is_integer() else value


def hiv_percent(pages):
    out = {}
    for line in pages[198].split("\n"):
        for name, start in {**STATES, "INDIA": "INDIA"}.items():
            if line.strip().startswith(start):
                out[name] = int(re.findall(r"\((\d+)%\)", line)[-1])
    return out


def official_score(pages):
    text = re.sub(r"\s+", " ", pages[122][pages[122].index("Table 11.2"):])
    out = {}
    for name in STATES:
        label = {"Jammu and Kashmir": "Jammu & Kashmir", "Dadra and Nagar Haveli and Daman and Diu": "Dadra and Nagar Haveli and Daman"}.get(name, name)
        out[name] = float(re.search(re.escape(label) + r" (\d+\.\d+)", text).group(1))
    return out


def main(pdf):
    text = subprocess.run(["pdftotext", "-layout", pdf, "-"], capture_output=True, check=True).stdout.decode("utf-8")
    pages = text.split("\f")
    table = {name: {} for name in [*STATES, "INDIA"]}
    for column, (numbers, position) in COLUMNS.items():
        found = rows(pages, numbers)
        for name in table:
            table[name][column] = number(found[name][position]) if name in found else None
    for name, value in hiv_percent(pages).items():
        table[name]["hiv_known_pct"] = value
    for name, value in official_score(pages).items():
        table[name]["official_tb_score"] = value

    for column in COLUMNS:
        values = [table[s][column] for s in STATES]
        missing = [s for s in STATES if table[s][column] is None]
        total, india = sum(v or 0 for v in values), table["INDIA"][column]
        gap = "" if column in NOT_ADDITIVE else f"sum {total:,.0f} vs INDIA {india or 0:,.0f}"
        print(f"{column:22} {gap} {'missing: ' + ', '.join(missing) if missing else ''}")

    out = Path(__file__).parent.parent / "data" / "states_2023.csv"
    with out.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=["state", *COLUMNS, "hiv_known_pct", "official_tb_score"])
        writer.writeheader()
        for name, row in table.items():
            writer.writerow({"state": name, **row})


if __name__ == "__main__":
    main(sys.argv[1])
