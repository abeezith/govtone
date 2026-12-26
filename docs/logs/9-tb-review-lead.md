# Agent log: Karnataka is my state. Is our TB approach working, and which states should we learn from to cure more patients? Find published studies on what works. Then log this decision for me: check every new patient for warning signs on the day of diagnosis and refer anyone who has one immediately, because I think high-risk patients are spotted late. The State TB Officer owns it, we expect 87% cured, and we review it on 30 June 2027. Draft a memo that asks District TB Officers to do this, to keep each referral open until the hospital confirms it has seen the patient, and to report by 28 February 2027 the share of referred patients whose arrival was confirmed. Finally, open the review page.

- Date: 2026-12-27
- Model: gemini-3.5-flash-lite
- Queries to the model: 8
- Tools used: assess_state ×1, states_to_learn_from ×1, search_studies ×1, challenge_decision ×1, log_decision ×1, draft_memo ×1, show_dashboard ×1
- Tokens: 54163 in, 726 out

## Query 1

Sent: the question.

> Karnataka is my state. Is our TB approach working, and which states should we learn from to cure more patients? Find published studies on what works. Then log this decision for me: check every new patient for warning signs on the day of diagnosis and refer anyone who has one immediately, because I think high-risk patients are spotted late. The State TB Officer owns it, we expect 87% cured, and we review it on 30 June 2027. Draft a memo that asks District TB Officers to do this, to keep each referral open until the hospital confirms it has seen the patient, and to report by 28 February 2027 the share of referred patients whose arrival was confirmed. Finally, open the review page.

**LLM response**

> I am checking Karnataka's current TB approach and assessing performance against peer states.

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

> I am checking which states to learn from for treatment success, searching for published studies, and challenging the decision parameters.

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

## Query 3

Sent: all 5 earlier turns (question, replies, tool calls and tool results).

**LLM response**

> I am searching for published studies on treating tuberculosis successfully.

**Tool call:** `search_studies`

```json
{
  "place": "Karnataka",
  "topic": "treatment success early deaths severe illness"
}
```

**Tool result:**

```json
{
  "topic": "treatment success early deaths severe illness",
  "place": "Karnataka",
  "count": 5,
  "studies": [
    {
      "id": "MED:33110793",
      "title": "Does provision of cash incentive to HIV-infected tuberculosis patients improve the treatment success in programme settings? A cohort study from South India.",
      "year": "2020",
      "journal": "Journal of family medicine and primary care",
      "abstract": "Background In April 2018, the Government of India launched ' Nikshay Poshan Yojana ' (NPY), a cash assistance scheme (500 Indian rupees [~8 USD] per month) intended to provide nutritional support and improve treatment outcomes among tuberculosis (TB) patients. Objective To compare the treatment outcomes of HIV-infected TB patients initiated on first-line anti-TB treatment in five selected districts of Karnataka, India before (April-September 2017) and after (April-September 2018) implementation of NPY. Methods This was a cohort study using secondary data routinely collected by the national TB and HIV programmes. Results A total of 630 patients were initiated on ATT before NPY and 591 patient",
      "url": "https://europepmc.org/article/MED/33110793",
      "loose_match": true
    },
    {
      "id": "MED:42077718",
      "title": "Reassessing Tuberculosis Treatment Outcomes by Sputum Liquid Culture Testing at the End of Treatment in Karnataka, India.",
      "year": "2026",
      "journal": "Cureus",
      "abstract": "Background Tuberculosis (TB) remains a major global health condition, particularly in low- and middle-income countries. Treatment failure and relapse are of great concern, and treatment monitoring is largely dependent on smear microscopy. Smear microscopy has its limitations, particularly in identifying low bacillary loads and viable bacilli. This study aimed to estimate the prevalence of treatment failure and its associated risk factors among drug-sensitive TB (DSTB) patients using sputum liquid culture testing at the end of treatment. Methods A cross-sectional study was conducted among microbiologically confirmed pulmonary DSTB patients between April and June 2024 in six randomly selected ",
      "url": "https://europepmc.org/article/MED/42077718",
      "loose_match": true
    },
    {
      "id": "MED:34203984",
      "title": "Screening People with Tuberculosis for High Risk of Severe Illness at Notification: Programmatic Experience from Karnataka, India.",
      "year": "2021",
      "journal": "Tropical medicine and infectious disease",
      "abstract": "Due to limited availability of diagnostics and capacity, people with tuberculosis do not always undergo systematic assessment for severe illness (requiring inpatient care). In Karnataka (south India), para-medical programme staff used a screening tool to identify people at 'high risk of severe illness', defined using indicators of very severe undernutrition, abnormal vital signs and poor performance status (any one): (i) body mass index (BMI) ≤ 14.0 kg/m 2 (ii) BMI ≤ 16.0 kg/m 2 with bilateral leg swelling (iii) respiratory rate > 24/min (iv) oxygen saturation < 94% (v) inability to stand without support. Of 3020 adults notified from public facilities (15 October to 30 November 2020) in 16 d",
      "url": "https://europepmc.org/article/MED/34203984",
      "loose_match": true
    },
    {
      "id": "PPR:PPR367014",
      "title": "Patient treatment pathways of multidrug-resistant tuberculosis cases in coastal South India: Road to a drug resistant tuberculosis center",
      "year": "2021",
      "journal": "",
      "abstract": "Background: : Delays in initiating multidrug-resistant tuberculosis (MDR TB) treatment adds risk to individual patients and the community due to disease progression, and on-going transmission. The Government of India offers free TB diagnosis and treatment, however many presumptive MDR TB patients wander within the Indian healthcare system and delay accessing the programme. To improve access to care, it is imperative to understand the treatment pathways taken by MDR TB patients. We aimed to describe the diagnostic and treatment pathway taken by presumptive MDR TB patients registered under Programmatic Management of Drug-resistant TB Program. Methods: : We conducted a cross-sectional study amo",
      "url": "https://europepmc.org/article/PPR/PPR367014",
      "loose_match": true
    },
    {
      "id": "MED:36593787",
      "title": "Tuberculosis treatment outcomes and patient support groups, southern India.",
      "year": "2023",
      "journal": "Bulletin of the World Health Organization",
      "abstract": "Objective To assess treatment outcomes in tuberculosis patients participating in support group meetings in five districts of Karnataka and Telangana states in southern India. Methods Tuberculosis patients from five selected districts who began treatment in 2019 were offered regular monthly support group meetings, with a focus on patients in urban slum areas with risk factors for adverse outcomes. We tracked the patients' participation in these meetings and extracted treatment outcomes from the Nikshay national tuberculosis database for the same patients in 2021. We compared treatment outcomes based on attendance of the support groups meetings. Findings Of 30 706 tuberculosis patients who sta",
      "url": "https://europepmc.org/article/MED/36593787",
      "loose_match": true
    }
  ],
  "note": "Studies marked loose_match share only some of the words. Use one only if its title fits the question, and tell the user it is loosely related."
}
```

## Query 4

Sent: all 7 earlier turns (question, replies, tool calls and tool results).

**LLM response**

> I am testing the decision to check high-risk patients against the challenge rules.

**Tool call:** `challenge_decision`

```json
{
  "expected_value": 87,
  "review_date": "2027-06-30",
  "state": "Karnataka",
  "indicator": "treatment_success"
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

## Query 5

Sent: all 9 earlier turns (question, replies, tool calls and tool results).

**LLM response**

> I am logging the decision to screen new patients for warning signs.

**User approval for `log_decision`:** approved

**Tool call:** `log_decision`

```json
{
  "indicator": "treatment_success",
  "expected_value": 87,
  "owner_role": "State TB Officer",
  "review_date": "2027-06-30",
  "likely_reason": "High-risk patients are spotted late.",
  "learn_from": "Tamil Nadu",
  "concern": "Curing is 84.6%, against 87.4% in similar states, with early deaths at 6.7%.",
  "decision": "Check every new patient for warning signs on the day of diagnosis and refer anyone who has one immediately.",
  "state": "Karnataka"
}
```

**Tool result:**

```json
{
  "id": "D10",
  "state": "Karnataka",
  "indicator": "treatment_success",
  "date": "2026-12-27",
  "value_then": 84.6,
  "cut_off": 85,
  "peer_median_then": 87.4,
  "verdict_then": "Not working and behind",
  "concern": "Curing is 84.6%, against 87.4% in similar states, with early deaths at 6.7%.",
  "likely_reason": "High-risk patients are spotted late.",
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

## Query 6

Sent: all 11 earlier turns (question, replies, tool calls and tool results).

**LLM response**

> I am drafting the memo for District TB Officers.

**User approval for `draft_memo`:** approved

**Tool call:** `draft_memo`

```json
{
  "instructions": [
    "Please check every new patient for warning signs on the day of diagnosis and refer anyone who has one immediately.",
    "Please keep each referral open until the hospital confirms it has seen the patient."
  ],
  "report_by": "2027-02-28",
  "early_sign": "Share of referred patients whose arrival was confirmed by the hospital",
  "decision_id": "D10"
}
```

**Tool result:**

```json
{
  "decision_id": "D10",
  "memo": {
    "status": "draft",
    "instructions": [
      "Please check every new patient for warning signs on the day of diagnosis and refer anyone who has one immediately.",
      "Please keep each referral open until the hospital confirms it has seen the patient."
    ],
    "early_sign": "Share of referred patients whose arrival was confirmed by the hospital",
    "report_by": "2027-02-28",
    "drafted": "2026-12-27"
  },
  "next": "Open the page with show_dashboard. The programme head edits, approves and sends the memo there. Say that it is a draft."
}
```

## Query 7

Sent: all 13 earlier turns (question, replies, tool calls and tool results).

**LLM response**

> I am opening the interactive review page.

**Tool call:** `show_dashboard`

```json
{
  "study_ids": [
    "MED:34203984",
    "MED:33110793"
  ],
  "state": "Karnataka"
}
```

**Tool result:**

```json
{
  "message": "The page is open for the user at http://127.0.0.1:8000/dashboard/z1paKlsZVz2tBcmOe-ZyRA. Do not repeat its contents; say in a sentence or two what to look at first."
}
```

## Query 8

Sent: all 15 earlier turns (question, replies, tool calls and tool results).

**LLM response**

> Karnataka's TB approach is not working: it misses both cut-offs with 81.9% found and 84.6% cured, ranking 19th among 21 large states. The indicator furthest behind is finding patients.
> 
> To cure more, test Tamil Nadu's practice of screening adults for severe illness at diagnosis, tried in Tamil Nadu (limit: results from three districts). Check first if staff can check for severe illness on the day of diagnosis.
> 
> Studies: Screening People with Tuberculosis for High Risk of Severe Illness at Notification: Programmatic Experience from Karnataka, India and Does provision of cash incentive to HIV-infected tuberculosis patients improve the treatment success in programme settings? A cohort study from South India (loosely related).
> 
> Decision D10 was logged. Challenge: Goal of 87% is below the peer median (87.4%); finding has a larger gap (81.9% vs 89.7%); treatment success takes six months, needing an early sign.
> 
> Next step: approve and send the draft memo on the interactive page.

## Final result

The last LLM response above, with no more tool calls.

**Number check (by code, not the model):** All 7 figures in the answer appear in the tool results or your question.

**What this run changed (by code, not the model):**

- Saved: decision D10.
- Saved: memo draft D10.
