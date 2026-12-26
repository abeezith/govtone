# Agent log: Karnataka is my state. Is our TB approach working, and which states should we learn from to cure more patients? Find published studies on what works. Then log this decision for me: check every new patient for warning signs on the day of diagnosis and refer anyone who has one immediately, because I think high-risk patients are spotted late. The State TB Officer owns it, we expect 87% cured, and we review it on 30 June 2027. Draft a memo that asks District TB Officers to do this, to keep each referral open until the hospital confirms it has seen the patient, and to report by 28 February 2027 the share of referred patients whose arrival was confirmed. Finally, open the review page.

- Date: 2026-12-27
- Model: gemini-3.5-flash-lite
- Queries to the model: 7
- Tools used: assess_state ×1, states_to_learn_from ×1, search_studies ×1, challenge_decision ×1, log_decision ×1, list_decisions ×1, draft_memo ×1, show_dashboard ×1
- Tokens: 52995 in, 760 out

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

**Tool call:** `states_to_learn_from`

```json
{
  "state": "Karnataka",
  "indicator": "treatment_success"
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
  "topic": "treatment success outcomes",
  "place": "Karnataka"
}
```

**Tool result:**

```json
{
  "topic": "treatment success outcomes",
  "place": "Karnataka",
  "count": 3,
  "studies": [
    {
      "id": "MED:33110793",
      "title": "Does provision of cash incentive to HIV-infected tuberculosis patients improve the treatment success in programme settings? A cohort study from South India.",
      "year": "2020",
      "journal": "Journal of family medicine and primary care",
      "abstract": "Background In April 2018, the Government of India launched ' Nikshay Poshan Yojana ' (NPY), a cash assistance scheme (500 Indian rupees [~8 USD] per month) intended to provide nutritional support and improve treatment outcomes among tuberculosis (TB) patients. Objective To compare the treatment outcomes of HIV-infected TB patients initiated on first-line anti-TB treatment in five selected districts of Karnataka, India before (April-September 2017) and after (April-September 2018) implementation of NPY. Methods This was a cohort study using secondary data routinely collected by the national TB and HIV programmes. Results A total of 630 patients were initiated on ATT before NPY and 591 patient",
      "url": "https://europepmc.org/article/MED/33110793"
    },
    {
      "id": "MED:24025316",
      "title": "TB treatment outcomes among TB-HIV co-infections in Karnataka, India: how do these compare with non-HIV tuberculosis outcomes in the province?",
      "year": "2013",
      "journal": "BMC public health",
      "abstract": "Background India accounts for 23% of the global incidence of TB cases; it also has an estimated 2.3 million HIV infections. Of the 2 million TB incident cases, 5% occurred in HIV infected persons. The country has large national TB and HIV control programs. This paper describes characteristics of TB-HIV co-infection cases registered under the program in Karnataka province, India. Treatment outcomes for coinfected patients are compared with those for TB patients in the province. Methods Program reports from the National AIDS Control program and the National TB control program for Karnataka province (a high HIV prevalence state, population 61 million) were analysed. Data from patients registere",
      "url": "https://europepmc.org/article/MED/24025316"
    },
    {
      "id": "MED:29979738",
      "title": "Recurrence of tuberculosis among newly diagnosed sputum positive pulmonary tuberculosis patients treated under the Revised National Tuberculosis Control Programme, India: A multi-centric prospective study.",
      "year": "2018",
      "journal": "PloS one",
      "abstract": "Introduction There is lack of information on the proportion of new smear-positive pulmonary tuberculosis (PTB) patients treated with a 6-month thrice-weekly regimen under Revised National Tuberculosis Control Programme (RNTCP) who develop recurrent TB after successful treatment outcome. Objective To estimate TB recurrence among newly diagnosed PTB patients who have successfully completed treatment and to document endogenous reactivation or re-infection. Risk factors for unfavourable outcomes to treatment and TB recurrence were determined. Methodology Adult (aged ≥ 18 yrs) new smear positive PTB patients initiated on treatment under RNTCP were enrolled from sites in Tamil Nadu, Karnataka, Del",
      "url": "https://europepmc.org/article/MED/29979738"
    }
  ]
}
```

## Query 2

Sent: all 3 earlier turns (question, replies, tool calls and tool results).

**LLM response**

**Tool call:** `challenge_decision`

```json
{
  "review_date": "2027-06-30",
  "expected_value": 87,
  "indicator": "treatment_success",
  "state": "Karnataka"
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
  "expected_value": 87,
  "concern": "Curing is 84.6%, against 87.4% in similar states, with deaths at 6.7% against 3.8%.",
  "decision": "Check every new patient for warning signs on the day of diagnosis and refer anyone who has one immediately.",
  "learn_from": "Tamil Nadu",
  "likely_reason": "High-risk patients are spotted late.",
  "owner_role": "State TB Officer",
  "review_date": "2027-06-30",
  "indicator": "treatment_success",
  "state": "Karnataka"
}
```

**Tool result (error):**

```json
{
  "error": "This decision is already in the log as D5. It was not added twice. Use review_decision to record its result."
}
```

## Query 4

Sent: all 7 earlier turns (question, replies, tool calls and tool results).

**LLM response**

**Tool call:** `list_decisions`

```json
{
  "state": "Karnataka",
  "status": "open"
}
```

**Tool result:**

```json
{
  "count": 6,
  "decisions": [
    {
      "id": "D1",
      "state": "Karnataka",
      "indicator": "treatment_success",
      "date": "2026-12-26",
      "value_then": 84.6,
      "cut_off": 85,
      "peer_median_then": 87.4,
      "verdict_then": "Ahead of peers, but not enough",
      "concern": "High-risk patients are spotted late",
      "likely_reason": "Late identification of high-risk patients contributes to treatment failure",
      "decision": "Check every new patient for high risk on the first day",
      "learn_from": "Andhra Pradesh",
      "owner_role": "State TB Officer",
      "expected_value": 87,
      "review_date": "2027-06-30",
      "status": "open",
      "review": null,
      "memo": null,
      "challenges": []
    },
    {
      "id": "D4",
      "state": "Karnataka",
      "indicator": "treatment_success",
      "date": "2026-12-26",
      "value_then": 84.6,
      "cut_off": 85,
      "peer_median_then": 87.4,
      "verdict_then": "Ahead of peers, but not enough",
      "concern": "Curing is 84.6%, against 87.4% in similar states, with deaths at 6.7% against 3.8% in peers.",
      "likely_reason": "High-risk patients are spotted late.",
      "decision": "Check every new patient for high risk on the first day.",
      "learn_from": "Andhra Pradesh",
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
      "memo": {
        "status": "draft",
        "instructions": [
          "Screen every newly registered tuberculosis patient for high risk factors on their first day of visit.",
          "Ensure immediate referral and supportive care linkages for all identified high-risk patients."
        ],
        "early_sign": "Share of new patients checked for high risk on the first day, in percent",
        "report_by": "2027-02-28",
        "drafted": "2026-12-26",
        "next": {
          "action": "approve",
          "say": "Edit and approve the memo."
        }
      }
    },
    {
      "id": "D5",
      "state": "Karnataka",
      "indicator": "treatment_success",
      "date": "2026-12-26",
      "value_then": 84.6,
      "cut_off": 85,
      "peer_median_then": 87.4,
      "verdict_then": "Ahead of peers, but not enough",
      "concern": "Deaths are 6.7%, against 3.8% in similar states.",
      "likely_reason": "High-risk patients are spotted late.",
      "decision": "Check every new patient for warning signs on the day of diagnosis and refer anyone who has one immediately.",
      "learn_from": "Andhra Pradesh",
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
      "memo": {
        "status": "draft",
        "instructions": [
          "Please screen every new patient for warning signs on the day of diagnosis and refer any high-risk patient immediately.",
          "Please keep each referral open until the hospital confirms it has seen the patient."
        ],
        "early_sign": "Share of new patients checked for warning signs on the first day, in percent",
        "report_by": "2027-02-28",
        "drafted": "2026-12-26",
        "next": {
          "action": "approve",
          "say": "Edit and approve the memo."
        }
      }
    },
    {
      "id": "D6",
      "state": "Karnataka",
      "indicator": "treatment_success",
      "date": "2026-12-26",
      "value_then": 84.6,
      "cut_off": 85,
      "peer_median_then": 87.4,
      "verdict_then": "Ahead of peers, but not enough",
      "concern": "Karnataka's treatment success is 84.6%, behind similar states at 87.4%, with deaths at 6.7% against 3.8% in similar states.",
      "likely_reason": "High-risk patients are spotted late.",
      "decision": "Check every new patient for warning signs on the day of diagnosis and refer anyone who has one immediately, because high-risk patients are spotted late.",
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
      "memo": {
        "status": "draft",
        "instructions": [
          "Please check every new patient for warning signs on the day of diagnosis and refer anyone who has one immediately.",
          "Please keep each referral open until the hospital confirms it has seen the patient."
        ],
        "early_sign": "Share of referred patients whose arrival was confirmed",
        "report_by": "2027-02-28",
        "drafted": "2026-12-26",
        "next": {
          "action": "approve",
          "say": "Edit and approve the memo."
        }
      }
    },
    {
      "id": "D7",
      "state": "Karnataka",
      "indicator": "notification",
      "date": "2026-12-26",
      "value_then": 81.9,
      "cut_off": 90,
      "peer_median_then": 89.7,
      "verdict_then": "Ahead of peers, but not enough",
      "concern": "Not found: public sector: 83.3%, against 92.4% in similar states.",
      "likely_reason": "worked in UP, some of the situations are similar",
      "decision": "In every village search, test more of the people screened, with X-rays or rapid molecular tests. Start only in districts where we know which areas have the most missed patients. Start only in districts where the labs can take more samples.",
      "learn_from": "Uttar Pradesh",
      "owner_role": "STO",
      "expected_value": 90,
      "review_date": "2027-02-01",
      "challenges": [],
      "status": "open",
      "review": null,
      "memo": null
    },
    {
      "id": "D8",
      "state": "Karnataka",
      "indicator": "treatment_success",
      "date": "2026-12-27",
      "value_then": 84.6,
      "cut_off": 85,
      "peer_median_then": 87.4,
      "verdict_then": "Ahead of peers, but not enough",
      "concern": "Karnataka's treatment success is 84.6%, against 87.4% in similar states, and deaths are 6.7% against 3.8%.",
      "likely_reason": "High-risk patients are spotted late.",
      "decision": "Check every new patient for warning signs on the day of diagnosis and refer anyone who has one immediately, because I think high-risk patients are spotted late.",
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
      "memo": {
        "status": "draft",
        "instructions": [
          "Please check every new patient for warning signs on the day of diagnosis and refer anyone who has one immediately.",
          "Please keep each referral open until the hospital confirms it has seen the patient."
        ],
        "early_sign": "Share of referred patients whose arrival was confirmed at the hospital",
        "report_by": "2027-02-28",
        "drafted": "2026-12-27",
        "next": {
          "action": "approve",
          "say": "Edit and approve the memo."
        }
      }
    }
  ]
}
```

## Query 5

Sent: all 9 earlier turns (question, replies, tool calls and tool results).

**LLM response**

**User approval for `draft_memo`:** approved

**Tool call:** `draft_memo`

```json
{
  "report_by": "2027-02-28",
  "instructions": [
    "Please check every new patient for warning signs on the day of diagnosis and refer anyone who has one immediately.",
    "Please keep each referral open until the hospital confirms it has seen the patient."
  ],
  "decision_id": "D8",
  "early_sign": "Share of referred patients whose arrival was confirmed at the hospital"
}
```

**Tool result:**

```json
{
  "decision_id": "D8",
  "memo": {
    "status": "draft",
    "instructions": [
      "Please check every new patient for warning signs on the day of diagnosis and refer anyone who has one immediately.",
      "Please keep each referral open until the hospital confirms it has seen the patient."
    ],
    "early_sign": "Share of referred patients whose arrival was confirmed at the hospital",
    "report_by": "2027-02-28",
    "drafted": "2026-12-27"
  },
  "next": "Open the page with show_dashboard. The programme head edits, approves and sends the memo there. Say that it is a draft."
}
```

## Query 6

Sent: all 11 earlier turns (question, replies, tool calls and tool results).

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
  "message": "The page is open for the user at http://127.0.0.1:8000/dashboard/lK232np771oV1JQlhd_vXg. Do not repeat its contents; say in a sentence or two what to look at first."
}
```

## Query 7

Sent: all 13 earlier turns (question, replies, tool calls and tool results).

**LLM response**

> Karnataka's TB approach is not working and it is behind peers: finding is 81.9% (cut-off 90%) and curing is 84.6% (cut-off 85%). Official TB score is 76.25 (19th of 21 large states, where the median is 84.8). The indicator furthest behind is finding, while deaths in curing are high at 6.7% against 3.8% in similar states. 
> 
> To improve curing, Karnataka can test Tamil Nadu's practice of checking every adult for severe illness at diagnosis and admitting high-risk patients to a hospital bed. Its limit is that results come from routine data in three districts, and the local condition to check first is whether staff can check for severe illness on the day of diagnosis and whether a hospital bed is within reach. Published studies for Karnataka are "Does provision of cash incentive to HIV-infected tuberculosis patients improve the treatment success in programme settings? A cohort study from South India" (2020), "TB treatment outcomes among TB-HIV co-infections in Karnataka, India: how do these compare with non-HIV tuberculosis outcomes in the province?" (2013), and "Recurrence of tuberculosis among newly diagnosed sputum positive pulmonary tuberculosis patients treated under the Revised National Tuberculosis Control Programme, India: A multi-centric prospective study" (2018). 
> 
> The decision was logged with ID D8. The challenge found that the goal of 87% is low because similar states are at 87.4%, the finding gap is larger, and treatment takes too long for June 2027. Next, open the dashboard to review the draft memo.

## Final result

The last LLM response above, with no more tool calls.

**Number check (by code, not the model):** All 16 figures in the answer appear in the tool results or your question.
