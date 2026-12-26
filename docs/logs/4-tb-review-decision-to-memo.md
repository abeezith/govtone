# Agent log: Karnataka is my state. Is our TB approach working, and which states should we learn from to cure more patients? Find published studies on what works. Then log this decision for me: check every new patient for high risk on the first day, because I think high-risk patients are spotted late. The State TB Officer owns it, we expect 87% cured, and we review it on 30 June 2027. Draft a memo that asks District TB Officers to start this and report by 28 February 2027. Finally, open the review page.

- Date: 2026-12-26
- Model: gemini-3.5-flash-lite
- Queries to the model: 8
- Tools used: assess_state ×1, states_to_learn_from ×1, search_studies ×1, challenge_decision ×1, log_decision ×1, draft_memo ×1, show_dashboard ×1
- Tokens: 45760 in, 765 out

## Query 1

Sent: the question.

> Karnataka is my state. Is our TB approach working, and which states should we learn from to cure more patients? Find published studies on what works. Then log this decision for me: check every new patient for high risk on the first day, because I think high-risk patients are spotted late. The State TB Officer owns it, we expect 87% cured, and we review it on 30 June 2027. Draft a memo that asks District TB Officers to start this and report by 28 February 2027. Finally, open the review page.

**LLM response**

> I am checking Karnataka's current state performance and gap analysis to see if the TB approach is working.

**Tool call:** `assess_state`

```json
{
  "state": "Karnataka"
}
```

**Tool result:**

```json
{
  "state": "Karnataka",
  "year": 2023,
  "verdict": "Ahead of peers, but not enough",
  "action": "Redesign strategy",
  "effective": false,
  "ahead_of_peers": true,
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
  "score": 85.1,
  "peer_median_score": 84.3,
  "official_score": 76.25,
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
    "Not published for Karnataka: Nutrition. The score uses the remaining 75 of 100 points, and peers are scored on the same ones.",
    "The score is within 2 points of the peer median, so read 'ahead' or 'behind' as 'about level'.",
    "The published TB score is 76.25, more than 5 points away from ours, partly because ours leaves out what is not published by state."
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

> I am identifying which states Karnataka should learn from for the treatment success indicator.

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
  ]
}
```

## Query 3

Sent: all 5 earlier turns (question, replies, tool calls and tool results).

**LLM response**

> I am searching published studies on early risk detection and deaths in tuberculosis treatment.

**Tool call:** `search_studies`

```json
{
  "topic": "early deaths high risk treatment success",
  "place": "India"
}
```

**Tool result:**

```json
{
  "topic": "early deaths high risk treatment success",
  "place": "India",
  "count": 5,
  "studies": [
    {
      "id": "PPR:PPR1391796",
      "title": "Scoping review of whole genome sequencing for genomic epidemiology and detection of drug-resistance for Mycobacterium tuberculosis in India: Implications for reaching End TB goals.",
      "year": "2026",
      "journal": "",
      "abstract": "Abstract India has the highest burden of tuberculosis (TB) globally, with an estimated 2.7 million new cases and 305,000 TB-related deaths in 2024, falling far short of the World Health Organization (WHO) End TB targets. Early detection of drug-resistant TB (DR-TB) and administration of appropriate anti-TB therapy could significantly improve treatment outcomes and reduce transmission. Whole-genome sequencing (WGS) shows great potential in improving DR-TB detection, guiding therapy, and aiding outbreak investigations to interrupt transmission. The purpose of this scoping review was to examine how WGS has been used for understanding TB transmission and detecting drug-resistant TB in India. Thi",
      "url": "https://europepmc.org/article/PPR/PPR1391796"
    },
    {
      "id": "MED:42286532",
      "title": "Comparison of the treatment outcomes and identification of the risk factors associated with unfavorable outcomes among extra pulmonary and pulmonary tuberculosis patients under NTEP.",
      "year": "2026",
      "journal": "BMC infectious diseases",
      "abstract": "Background India contributes approximately 27% to the global Tuberculosis burden, with Pulmonary TB representing the predominant form of the disease. Extrapulmonary Tuberculosis contributes to around 20% of total TB burden worldwide. Diagnosing epTB is more challenging compared to pTB. Despite adequate awareness and efforts, it still remains under-diagnosed and underreported even in high burden countries like India. Identification of the risk factors associated with unfavorable outcomes can definitely improve morbidity and mortality burden of the disease. Material methods Medical records of 2624 patients above 18 years of age and treated for TB under NTEP over 1 year (1 June 2023 to 31 May 2",
      "url": "https://europepmc.org/article/MED/42286532"
    },
    {
      "id": "MED:40953205",
      "title": "Identifying High-Risk Tuberculosis Cases: Implementation of a Programmatic Screening Tool in Bengaluru.",
      "year": "2025",
      "journal": "International journal of mycobacteriology",
      "abstract": "Background Tuberculosis (TB) remains a significant global health challenge, causing 1.3 million deaths in 2020. The COVID-19 pandemic has further exacerbated the TB burden, leading to an 11% rise in TB mortality in India from 2019 to 2020. The World Health Organization aims to reduce TB deaths by 90% by 2030 and 95% by 2035. Early identification and management of severely ill TB patients are crucial for achieving these targets. This study aimed to identify adult TB patients at high risk of severe illness (HRSI) using a programmatic screening tool, assess referral linkages, and evaluate care outcomes within the first 7 days post-diagnosis in Bengaluru, India. Methods A cross-sectional study w",
      "url": "https://europepmc.org/article/MED/40953205"
    },
    {
      "id": "MED:41126216",
      "title": "\"Differentiated care is not a matter of feasibility but a necessity\"- service providers' perception on initiating a comprehensive tuberculosis care package (CCp-K) to reduce deaths in Kerala, India.",
      "year": "2025",
      "journal": "BMC health services research",
      "abstract": "Background Kerala reports one of the highest case fatality rates and high prevalence of comorbidities and risk factors among persons with tuberculosis (PwTB). We developed a comprehensive care model (CCp-K) focusing on triaging persons with tuberculosis for severe illness, uncontrolled diabetes, alcohol and nicotine dependence at diagnosis, and ensuring inpatient care and follow-up. In the pre-implementation phase, we explored the barriers, facilitators, and perceived suggestions in the design and implementation of CCp-K from various interest holders for sustainable implementation. Methods We conducted an interest holder mapping and using the Power-Interest matrix of Mendelow, we purposively",
      "url": "https://europepmc.org/article/MED/41126216"
    },
    {
      "id": "MED:38038600",
      "title": "Early Microbiologic Markers of Pulmonary Tuberculosis Treatment Outcomes.",
      "year": "2023",
      "journal": "Annals of the American Thoracic Society",
      "abstract": "Rationale: Earlier biomarkers of pulmonary tuberculosis (PTB) treatment outcomes are critical to monitor shortened anti-TB treatment (ATT). Objectives: To identify early microbiologic markers of unfavorable TB treatment outcomes. Methods: We performed a subanalysis of 2 prospective TB cohort studies conducted from 2013 to 2019 in India. We included participants aged ⩾18 years who initiated 6-month ATT for clinically or microbiologically diagnosed drug-sensitive PTB and completed at least one follow-up visit. Sputum specimens were subjected to a baseline Xpert Mycobacterium tuberculosis /rifampin (MTB/RIF) assay, acid-fast bacilli (AFB) microscopy and liquid and solid cultures, and serial AFB",
      "url": "https://europepmc.org/article/MED/38038600"
    }
  ]
}
```

## Query 4

Sent: all 7 earlier turns (question, replies, tool calls and tool results).

**LLM response**

> I am testing the decision to check every new patient for high risk on the first day against the criteria.

**Tool call:** `challenge_decision`

```json
{
  "indicator": "treatment_success",
  "expected_value": 87,
  "review_date": "2027-06-30",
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

## Query 5

Sent: all 9 earlier turns (question, replies, tool calls and tool results).

**LLM response**

> I am logging the decision to check every new patient for high risk on the first day.

**User approval for `log_decision`:** approved

**Tool call:** `log_decision`

```json
{
  "review_date": "2027-06-30",
  "owner_role": "State TB Officer",
  "state": "Karnataka",
  "indicator": "treatment_success",
  "expected_value": 87,
  "learn_from": "Andhra Pradesh",
  "decision": "Check every new patient for high risk on the first day.",
  "likely_reason": "High-risk patients are spotted late.",
  "concern": "Curing is 84.6%, against 87.4% in similar states, with deaths at 6.7% against 3.8% in peers."
}
```

**Tool result:**

```json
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
  "memo": null
}
```

## Query 6

Sent: all 11 earlier turns (question, replies, tool calls and tool results).

**LLM response**

> I am drafting the memo for District TB Officers to start checking high-risk patients on day one and report by February 28, 2027.

**User approval for `draft_memo`:** approved

**Tool call:** `draft_memo`

```json
{
  "instructions": [
    "Screen every newly registered tuberculosis patient for high risk factors on their first day of visit.",
    "Ensure immediate referral and supportive care linkages for all identified high-risk patients."
  ],
  "decision_id": "D4",
  "report_by": "2027-02-28",
  "early_sign": "Share of new patients checked for high risk on the first day, in percent"
}
```

**Tool result:**

```json
{
  "decision_id": "D4",
  "memo": {
    "status": "draft",
    "instructions": [
      "Screen every newly registered tuberculosis patient for high risk factors on their first day of visit.",
      "Ensure immediate referral and supportive care linkages for all identified high-risk patients."
    ],
    "early_sign": "Share of new patients checked for high risk on the first day, in percent",
    "report_by": "2027-02-28",
    "drafted": "2026-12-26"
  },
  "next": "Open the page with show_dashboard. The programme head edits, approves and sends the memo there. Say that it is a draft."
}
```

## Query 7

Sent: all 13 earlier turns (question, replies, tool calls and tool results).

**LLM response**

> I am opening the interactive review dashboard for Karnataka.

**Tool call:** `show_dashboard`

```json
{
  "state": "Karnataka",
  "study_ids": [
    "MED:40953205",
    "MED:41126216"
  ],
  "headline": "Karnataka's curing rate is 84.6% (peer median 87.4%), with deaths at 6.7% against 3.8% in peers. Finding notification is 81.9% against 89.7%."
}
```

**Tool result:**

```json
{
  "message": "The page is open for the user at http://127.0.0.1:8000/dashboard/_tqNCXAj2dEtY5blFuR_ww. Do not repeat its contents; say in a sentence or two what to look at first."
}
```

## Query 8

Sent: all 15 earlier turns (question, replies, tool calls and tool results).

**LLM response**

> Karnataka's TB approach is not fully working: treatment success is 84.6% against a peer median of 87.4%, driven by a high death rate of 6.7% compared to 3.8% in similar states. The largest notification gap is also behind peers at 81.9%. 
> 
> Learn from Andhra Pradesh (94.7% cured). Published studies (such as International Journal of Mycobacteriology, 2025) emphasize implementing programmatic screening tools for high-risk patients to reduce mortality. 
> 
> Challenge results noted the goal is low relative to peers and the timeline is tight. Decision D4 was logged for checking high-risk patients on day one, and a memo draft was created. 
> 
> Review the interactive dashboard to approve the memo and track progress.

## Final result

The last LLM response above, with no more tool calls.
