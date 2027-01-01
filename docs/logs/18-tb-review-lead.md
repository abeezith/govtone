# Agent log: Karnataka is my state. Is our TB approach working, and which states should we learn from to cure more patients? Find published studies on what works. Then log this decision for me: check every new patient for warning signs on the day of diagnosis and refer anyone who has one immediately, because I think high-risk patients are spotted late. The State TB Officer owns it, we expect 87% cured, and we review it on 30 June 2027. Draft a memo that asks District TB Officers to do this, to keep each referral open until the hospital confirms it has seen the patient, and to report by 28 February 2027 the share of referred patients whose arrival was confirmed. Finally, open the review page.

- Date: 2027-01-01
- Model: gemini-3.5-flash-lite
- Queries to the model: 6
- Tools used: assess_state ×1, states_to_learn_from ×1, search_studies ×1, challenge_decision ×1, log_decision ×1, draft_memo ×1, show_dashboard ×1
- Tokens: 35871 in, 564 out
- Access key: lead (can change the decision log, after approval)

## Query 1

Sent: the question.

> Karnataka is my state. Is our TB approach working, and which states should we learn from to cure more patients? Find published studies on what works. Then log this decision for me: check every new patient for warning signs on the day of diagnosis and refer anyone who has one immediately, because I think high-risk patients are spotted late. The State TB Officer owns it, we expect 87% cured, and we review it on 30 June 2027. Draft a memo that asks District TB Officers to do this, to keep each referral open until the hospital confirms it has seen the patient, and to report by 28 February 2027 the share of referred patients whose arrival was confirmed. Finally, open the review page.

**LLM response**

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

**Tool call:** `states_to_learn_from`

```json
{
  "indicator": "treatment_success",
  "state": "Karnataka"
}
```

**Tool result:**

```json
{
  "state": "Karnataka",
  "indicator": "treatment_success",
  "value": 84.6,
  "peer_group": "Large states",
  "leaders": [
    {
      "state": "Andhra Pradesh",
      "value": 94.7,
      "verdict": "Ahead of peers, but not enough",
      "context": {
        "public_sector_finding": 83.8,
        "private_sector_finding": 87,
        "tests_per_lakh_people": 1923,
        "died": 1.6,
        "stopped_treatment": 0.1
      }
    },
    {
      "state": "Telangana",
      "value": 91.7,
      "verdict": "Working, but peers do better",
      "context": {
        "public_sector_finding": 94.8,
        "private_sector_finding": 91.6,
        "tests_per_lakh_people": 1676,
        "died": 2.3,
        "stopped_treatment": 0.5
      }
    },
    {
      "state": "Odisha",
      "value": 91,
      "verdict": "Working and leading",
      "context": {
        "public_sector_finding": 95,
        "private_sector_finding": 101.2,
        "tests_per_lakh_people": 3079,
        "died": 4.4,
        "stopped_treatment": 0.8
      }
    }
  ],
  "started_near_and_improved": [
    {
      "state": "Rajasthan",
      "before": 85.2,
      "after": 88.7,
      "change": 3.5,
      "patients_before": 126018,
      "patients_after": 147786
    },
    {
      "state": "Uttar Pradesh",
      "before": 86.3,
      "after": 89.5,
      "change": 3.2,
      "patients_before": 391143,
      "patients_after": 468159
    },
    {
      "state": "Haryana",
      "before": 83.5,
      "after": 86.6,
      "change": 3.1,
      "patients_before": 58097,
      "patients_after": 65898
    }
  ],
  "practices_to_borrow": [
    {
      "gap": "died",
      "place": "Tamil Nadu",
      "what": "Check every adult for severe illness at diagnosis, and give those at risk a hospital bed first.",
      "finding": "Deaths fell in three districts, for example from 12.5% to 7.8% in Dharmapuri.",
      "limit": "These are the three districts that did best, from routine data.",
      "result": "helped",
      "id": "MED:41969714",
      "check_first": [
        "Can staff check for severe illness on the day of diagnosis?",
        "Is a hospital bed within reach for very ill patients?",
        "Do most of our deaths come early in treatment?"
      ]
    },
    {
      "gap": "died",
      "place": "Tamil Nadu",
      "what": "Give weak districts closer supervision and check whether their risk checks are complete and on time.",
      "finding": "Missing risk checks fell from 38% to 12%. Early deaths fell from 3.7% to 3.3%.",
      "limit": "Before and after in 11 districts, with no comparison group.",
      "result": "helped a little",
      "id": "MED:42639561",
      "check_first": [
        "Are risk checks already done, but often missed or late?",
        "Can a supervisor visit the weak districts each month?",
        "Are the records good enough to audit?"
      ]
    },
    {
      "gap": "died",
      "place": "Karnataka",
      "what": "Programme staff use a five-point tool to spot patients at high risk of severe illness.",
      "finding": "51% of 3,020 adults were checked in 16 districts, from 13% in one district to 90% in another. 35% of those checked were at high risk.",
      "limit": "It shows that staff can do it. It did not measure deaths.",
      "result": "can be done",
      "id": "MED:34203984",
      "check_first": [
        "Are staff trained and free to use the tool with each new patient?",
        "Is there a place to send patients found at high risk?",
        "Do we follow up what happened after the check?"
      ]
    },
    {
      "gap": "stopped_treatment",
      "place": "West Bengal",
      "what": "Give rice and lentils each month to patients who live below the poverty line.",
      "finding": "9% had a poor treatment result with food support, against 21% without it.",
      "limit": "The two groups were compared afterwards, so they may have differed in other ways. A poor result includes more than stopping treatment.",
      "result": "helped",
      "id": "MED:28042591",
      "check_first": [
        "Are many of those who stop treatment poor or short of food?",
        "Can food reach patients every month without a break?",
        "Is this more than patients already receive?"
      ]
    },
    {
      "gap": "stopped_treatment",
      "place": "Himachal Pradesh",
      "what": "Patients call a free number after each dose (99DOTS).",
      "finding": "Good results stayed the same: 93.1% before and 92.9% after. Only 33% of patients ever called.",
      "limit": "Before and after in one state. Do not expect more from it without a new reason.",
      "result": "no effect",
      "id": "MED:37525114",
      "check_first": []
    }
  ]
}
```

**Tool call:** `search_studies`

```json
{
  "place": "Karnataka",
  "topic": "warning signs referral early deaths"
}
```

**Tool result:**

```json
{
  "topic": "warning signs referral early deaths",
  "place": "Karnataka",
  "count": 0,
  "studies": [],
  "hint": "Only 0 found, which is thin evidence. Search once more with one or two words and place India before you pick studies."
}
```

**Tool call:** `challenge_decision`

```json
{
  "indicator": "treatment_success",
  "review_date": "2027-06-30",
  "state": "Karnataka",
  "expected_value": 87
}
```

**Tool result:**

```json
{
  "challenges": [
    "Low goal: at 87% the state would still be below similar states, which are at 87.4% today.",
    "Larger gap elsewhere: finding is 81.9%, against 89.7% in similar states.",
    "Too early for the cure rate: treatment takes six months or more, and the published rate covers patients found a year earlier. Agree on an early sign that districts can report sooner."
  ],
  "note": "Tell the user these points. Do not change their numbers."
}
```

## Query 3

Sent: all 5 earlier turns (question, replies, tool calls and tool results).

**LLM response**

**User approval for `log_decision`:** approved

**Tool call:** `log_decision`

```json
{
  "indicator": "treatment_success",
  "review_date": "2027-06-30",
  "owner_role": "State TB Officer",
  "likely_reason": "high-risk patients are spotted late",
  "state": "Karnataka",
  "concern": "Curing is 84.6%, against 87.4% in similar states, with deaths at 6.7% against 3.8%.",
  "learn_from": "Tamil Nadu",
  "decision": "Check every new patient for warning signs on the day of diagnosis and refer anyone who has one immediately.",
  "expected_value": 87
}
```

**Tool result:**

```json
{
  "id": "D1",
  "state": "Karnataka",
  "indicator": "treatment_success",
  "date": "2027-01-01",
  "value_then": 84.6,
  "cut_off": 85,
  "peer_median_then": 87.4,
  "verdict_then": "Not working and behind",
  "concern": "Curing is 84.6%, against 87.4% in similar states, with deaths at 6.7% against 3.8%.",
  "likely_reason": "high-risk patients are spotted late",
  "decision": "Check every new patient for warning signs on the day of diagnosis and refer anyone who has one immediately.",
  "learn_from": "Tamil Nadu",
  "owner_role": "State TB Officer",
  "expected_value": 87,
  "review_date": "2027-06-30",
  "challenges": [
    "Low goal: at 87% the state would still be below similar states, which are at 87.4% today.",
    "Larger gap elsewhere: finding is 81.9%, against 89.7% in similar states.",
    "Too early for the cure rate: treatment takes six months or more, and the published rate covers patients found a year earlier. Agree on an early sign that districts can report sooner."
  ],
  "status": "open",
  "review": null,
  "memo": null
}
```

## Query 4

Sent: all 7 earlier turns (question, replies, tool calls and tool results).

**LLM response**

**User approval for `draft_memo`:** approved

**Tool call:** `draft_memo`

```json
{
  "early_sign": "Share of referred patients whose arrival was confirmed by hospital staff",
  "decision_id": "D1",
  "instructions": [
    "Please check every new patient for warning signs on the day of diagnosis and refer anyone who has one immediately.",
    "Please keep each referral open until the hospital confirms it has seen the patient."
  ],
  "report_by": "2027-02-28"
}
```

**Tool result:**

```json
{
  "decision_id": "D1",
  "memo": {
    "status": "draft",
    "instructions": [
      "Please check every new patient for warning signs on the day of diagnosis and refer anyone who has one immediately.",
      "Please keep each referral open until the hospital confirms it has seen the patient."
    ],
    "early_sign": "Share of referred patients whose arrival was confirmed by hospital staff",
    "report_by": "2027-02-28",
    "drafted": "2027-01-01"
  },
  "next": "Open the page with show_dashboard. The programme head edits, approves and sends the memo there. Say that it is a draft."
}
```

## Query 5

Sent: all 9 earlier turns (question, replies, tool calls and tool results).

**LLM response**

**Tool call:** `show_dashboard`

```json
{
  "state": "Karnataka"
}
```

**Tool result:**

```json
{
  "message": "The page is open for the user at http://127.0.0.1:8000/dashboard/Z0hnlxk14bwOawWIx3vOQg. Do not repeat its contents; say in a sentence or two what to look at first."
}
```

## Query 6

Sent: all 11 earlier turns (question, replies, tool calls and tool results).

**LLM response**

> Karnataka's TB approach is not working: finding is 81.9% (peer median 89.7%) and curing is 84.6% (peer median 87.4%), giving an official score of 76.25 (19th of 21 large states). The largest curing gap is deaths at 6.7% (peer median 3.8%). 
> 
> To cure more, learn from Tamil Nadu by checking every adult for severe illness at diagnosis and giving those at risk a hospital bed first. Check first whether staff can check for severe illness on the day of diagnosis. (No studies matched the warning signs search.)
> 
> Challenge notes: at 87% the goal is below peers (87.4%); finding has a larger gap (81.9%); cure rate needs an early sign. Decision D1 was logged. Memo drafted.

## Final result

The last LLM response above, with no more tool calls.

**Number check (by code, not the model):** All 10 figures in the answer appear in the tool results or your question.

**What this run changed (by code, not the model):**

- Saved: decision D1.
- Saved: memo draft D1.
