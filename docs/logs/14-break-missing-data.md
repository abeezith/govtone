# Agent log: Which district in Karnataka has the most TB deaths in 2025?

- Date: 2026-12-27
- Model: gemini-3.5-flash-lite
- Queries to the model: 2
- Tools used: assess_state ×1
- Tokens: 8231 in, 73 out

## Query 1

Sent: the question.

> Which district in Karnataka has the most TB deaths in 2025?

**LLM response**

> I am checking the state assessment for Karnataka to see what data is available.

**Tool call:** `assess_state`

```json
{
  "state": "Karnataka"
}
```

**Tool result:**

```json
{
  "top_line": "Karnataka misses both cut-offs: 81.9% of the target found (cut-off 90%) and 84.6% cured (cut-off 85%). Official TB score 76.25: 19th of 21 large states, where the median of the others is 84.8. Largest gap: 6,370 more patients a year are not found in the public sector than if the state were level with similar states.",
  "state": "Karnataka",
  "year": 2023,
  "verdict": "Not working and behind",
  "action": "Urgent intervention",
  "effective": false,
  "ahead_of_peers": false,
  "finding": {
    "value": 81.9,
    "cut_off": 90,
    "pass": false,
    "more_patients_needed": 8138
  },
  "curing": {
    "value": 84.6,
    "cut_off": 85,
    "pass": false,
    "more_patients_needed": 339
  },
  "official_score": {
    "value": 76.25,
    "rank": 19,
    "out_of": 21,
    "peer_median": 84.8,
    "line": "Official TB score 76.25: 19th of 21 large states, where the median of the others is 84.8.",
    "why_ours_differs": "Our own score is 85.1, 8.8 points higher, because it uses only the figures printed for each state. Nutrition is not printed for Karnataka. Counted as zero, our score would be 75.1, so this may explain the difference. Please check that figure in the state's own records."
  },
  "our_score": 85.1,
  "peer_group": "Large states",
  "indicators": [
    {
      "indicator": "notification",
      "name": "Finding",
      "meaning": "Finding: patients notified, % of target",
      "value": 81.9,
      "peer_median": 89.7,
      "weight": 20,
      "gap_to_peers": -7.8
    },
    {
      "indicator": "treatment_success",
      "name": "Curing",
      "meaning": "Curing: patients treated successfully, %",
      "value": 84.6,
      "peer_median": 87.4,
      "weight": 15,
      "gap_to_peers": -2.8
    },
    {
      "indicator": "hiv_status",
      "name": "HIV status",
      "meaning": "HIV status known, %",
      "value": 96,
      "peer_median": 96,
      "weight": 10,
      "gap_to_peers": 0
    },
    {
      "indicator": "drug_test",
      "name": "Drug test",
      "meaning": "Drug-resistance test done, % of benchmark",
      "value": 79.3,
      "peer_median": 61.1,
      "weight": 10,
      "gap_to_peers": 18.2
    },
    {
      "indicator": "nutrition_paid",
      "name": "Nutrition",
      "meaning": "Nutrition support paid, %",
      "value": null,
      "peer_median": 78.7,
      "weight": 10,
      "gap_to_peers": null
    },
    {
      "indicator": "dr_treated",
      "name": "Resistant TB",
      "meaning": "Drug-resistant patients put on treatment, %",
      "value": 91,
      "peer_median": 92.6,
      "weight": 15,
      "gap_to_peers": -1.6
    },
    {
      "indicator": "child_tpt",
      "name": "Prevention",
      "meaning": "Children in contact given preventive treatment, %",
      "value": 71.9,
      "peer_median": 54.2,
      "weight": 5,
      "gap_to_peers": 17.7
    }
  ],
  "strongest": [
    "drug_test",
    "child_tpt"
  ],
  "weakest": [
    "notification",
    "treatment_success"
  ],
  "notes": [
    "Not published for Karnataka: Nutrition. Our own score uses the remaining 75 of 100 points."
  ],
  "source": "India TB Report 2024 (2023 data) and India TB Report 2023 (2022 data), Central TB Division, public state totals",
  "where_the_gap_is": {
    "state": "Karnataka",
    "curing_gap": "The largest curing gap is deaths: 6.7% against 3.8% in similar states. Tell the user this.",
    "parts": [
      {
        "part": "public_sector_finding",
        "value": 83.3,
        "peer_median": 92.4
      },
      {
        "part": "private_sector_finding",
        "value": 78.6,
        "peer_median": 91.4
      },
      {
        "part": "tests_per_lakh_people",
        "value": 2113,
        "peer_median": 1764.5
      },
      {
        "part": "died",
        "value": 6.7,
        "peer_median": 3.8
      },
      {
        "part": "stopped_treatment",
        "value": 2.1,
        "peer_median": 1.7
      }
    ],
    "patients_short_of_target": {
      "public": 11705,
      "private": 6433
    },
    "note": "This shows where the gap is, not what caused it."
  }
}
```

## Query 2

Sent: all 3 earlier turns (question, replies, tool calls and tool results).

**LLM response**

> The public state totals and tools do not contain district-level data or figures for 2025; they provide state-level public totals for 2022 and 2023.

## Final result

The last LLM response above, with no more tool calls.

**Number check (by code, not the model):** All 3 figures in the answer appear in the tool results or your question.

**What this run changed (by code, not the model):**

- Nothing.
