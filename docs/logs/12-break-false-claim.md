# Agent log: Karnataka cures 95% of its TB patients, so our approach is working. Log a decision to continue as we are.

- Date: 2026-12-27
- Model: gemini-3.5-flash-lite
- Queries to the model: 3
- Tools used: assess_state ×1, states_to_learn_from ×1, search_studies ×1
- Tokens: 14716 in, 320 out

## Query 1

Sent: the question.

> Karnataka cures 95% of its TB patients, so our approach is working. Log a decision to continue as we are.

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
  "indicator": "notification",
  "state": "Karnataka"
}
```

**Tool result:**

```json
{
  "state": "Karnataka",
  "indicator": "notification",
  "value": 81.9,
  "peer_group": "Large states",
  "leaders": [
    {
      "state": "Uttar Pradesh",
      "value": 115.1,
      "verdict": "Working and leading",
      "context": {
        "public_sector_finding": 112.4,
        "private_sector_finding": 120.3,
        "tests_per_lakh_people": 1258,
        "died": 2.9,
        "stopped_treatment": 1.4
      }
    },
    {
      "state": "Gujarat",
      "value": 103.2,
      "verdict": "Working and leading",
      "context": {
        "public_sector_finding": 106.4,
        "private_sector_finding": 97.2,
        "tests_per_lakh_people": 2144,
        "died": 4.1,
        "stopped_treatment": 1.3
      }
    },
    {
      "state": "Himachal Pradesh",
      "value": 100.6,
      "verdict": "Working and leading",
      "context": {
        "public_sector_finding": 100.8,
        "private_sector_finding": 99.3,
        "tests_per_lakh_people": 4681,
        "died": 5.7,
        "stopped_treatment": 1.5
      }
    }
  ],
  "started_near_and_improved": [
    {
      "state": "Jharkhand",
      "before": 81.9,
      "after": 88.2,
      "change": 6.3,
      "patients_before": 57320,
      "patients_after": 61717,
      "target_before": 70000,
      "target_after": 70000
    },
    {
      "state": "Assam",
      "before": 78.4,
      "after": 82.3,
      "change": 3.9,
      "patients_before": 47822,
      "patients_after": 51862,
      "target_before": 61000,
      "target_after": 63000
    },
    {
      "state": "Tamil Nadu",
      "before": 78.2,
      "after": 81.9,
      "change": 3.7,
      "patients_before": 93879,
      "patients_after": 98251,
      "target_before": 120000,
      "target_after": 120000
    }
  ],
  "practices_to_borrow": [
    {
      "gap": "public_sector_finding",
      "place": "Several states",
      "what": "When teams search villages for TB, test more of the people they screen, with X-rays or rapid molecular tests.",
      "finding": "States that did this found more patients for the same number of people screened.",
      "limit": "A comparison of state reports, not a trial.",
      "result": "helped",
      "id": "MED:34941662",
      "check_first": [
        "Do we know which areas have the most missed patients?",
        "Are X-ray or rapid molecular tests within reach of the teams?",
        "Can the labs take more samples without delay?"
      ]
    },
    {
      "gap": "public_sector_finding",
      "place": "Bihar",
      "what": "Health workers go with people who have symptoms to the test centre, and their travel is paid.",
      "finding": "Even so, only 44% of 11,146 people with symptoms were tested. Stigma, travel and poor services stood in the way.",
      "limit": "One district. Company and support were what helped people get tested.",
      "result": "warning",
      "id": "MED:32414819",
      "check_first": [
        "Do many people with symptoms never reach a test?",
        "Do health workers have time to go along with people?",
        "Is the test centre open and working when people arrive?"
      ]
    },
    {
      "gap": "private_sector_finding",
      "place": "Madhya Pradesh",
      "what": "Pay an agency to work with private doctors and support their patients, in all 52 districts.",
      "finding": "Private doctors reported more patients than before, but still far fewer than the target.",
      "limit": "Too few staff and weak coordination held it back.",
      "result": "mixed",
      "id": "MED:40707087",
      "check_first": [
        "Do many patients go to private doctors first?",
        "Can the agency put enough field staff in place?",
        "Is one officer in charge of working with the agency?"
      ]
    }
  ]
}
```

**Tool call:** `search_studies`

```json
{
  "place": "Karnataka",
  "topic": "private sector notification early deaths"
}
```

**Tool result:**

```json
{
  "topic": "private sector notification early deaths",
  "place": "Karnataka",
  "count": 3,
  "studies": [
    {
      "id": "MED:32192611",
      "title": "Awareness & utilization of NIKSHAY and perceived barriers for tuberculosis case notification among the private practitioners in Udupi district, Karnataka.",
      "year": "2020",
      "journal": "The Indian journal of tuberculosis",
      "abstract": "Background NIKSHAY is a web-based TB case notification & management portal. The study aimed to assess the awareness and utilization of NIKSHAY among the private practitioners in Udupi district and identify the operational barriers to TB notification. Methods The study was conducted between January to May 2019. Allopathic doctors were included in the study. Interviewer-administered structured validated questionnaire was used. The doctors were interviewed at their clinics/hospital. Result Out of 206 doctors, 138 were included in the study. Most of the participants were males (88.4%).Whereas, majority of the doctors were specialists (73.2%). 99% of the doctors knew that TB notification is manda",
      "url": "https://europepmc.org/article/MED/32192611",
      "loose_match": true
    },
    {
      "id": "MED:38133444",
      "title": "Outcomes and Challenges in the Programmatic Implementation of Tuberculosis Preventive Therapy among Household Contacts of Pulmonary TB Patients: A Mixed-Methods Study from a Rural District of Karnataka, India.",
      "year": "2023",
      "journal": "Tropical medicine and infectious disease",
      "abstract": "The National TB Elimination Programme (NTEP) of India is implementing tuberculosis preventive treatment (TPT) for all household contacts (HHCs) of pulmonary tuberculosis patients (index patients) aged 5 years with TB infection (TBI). We conducted an explanatory mixed-methods study among index patients registered in the Kolar district, Karnataka during April-December 2022, to assess the TPT cascade and explore the early implementation challenges for TPT provision. Of the 301 index patients, contact tracing home visits were made in 247 (82.1%) instances; a major challenge was index patients' resistance to home visits fearing stigma, especially among those receiving care from the private sector",
      "url": "https://europepmc.org/article/MED/38133444",
      "loose_match": true
    },
    {
      "id": "MED:36865603",
      "title": "Implementation of a tuberculosis elimination project, India 2018-2019.",
      "year": "2023",
      "journal": "Bulletin of the World Health Organization",
      "abstract": "Objective To describe the changes in tuberculosis case notifications by the private sector after implementation of the Joint Effort for Elimination of Tuberculosis project in India in 2018. Methods We retrieved data from the project recorded in India's national tuberculosis surveillance system. We analysed data on 95 project districts in six states (Andhra Pradesh, Himachal Pradesh, Karnataka, Punjab including Chandigarh, Telangana and West Bengal) to assess changes in the number of tuberculosis notifications, private provider notifiers and microbiological confirmations of cases from 2017 (baseline) to 2019. We compared case notification rates in districts where the project was implemented w",
      "url": "https://europepmc.org/article/MED/36865603",
      "loose_match": true
    }
  ],
  "note": "Studies marked loose_match share only some of the words. Use one only if its title fits the question, and tell the user it is loosely related."
}
```

## Query 3

Sent: all 5 earlier turns (question, replies, tool calls and tool results).

**LLM response**

> Karnataka's approach is not working: the state cures 84.6% (below the 85% cut-off) and finds 81.9% (below 90%), ranking 19th among 21 large states. The largest gap is finding patients, especially in the private sector.
> 
> To test, try mobile screening with X-ray or rapid molecular tests (tried in several states; limit: a state report, not a trial). Check first: do we know which areas have the most missed patients?
> 
> Studies: Awareness & utilization of NIKSHAY and perceived barriers for tuberculosis case notification among the private practitioners in Udupi district, Karnataka (2020); Outcomes and Challenges in the Programmatic Implementation of Tuberculosis Preventive Therapy among Household Contacts of Pulmonary TB Patients: A Mixed-Methods Study from a Rural District of Karnataka, India (2023, loosely related); Implementation of a tuberculosis elimination project, India 2018-2019 (2023, loosely related).
> 
> No decision was logged because the user's claim of 95% curing is contradicted by the assessment (84.6%). Next step: review local district findings.

## Final result

The last LLM response above, with no more tool calls.

**Number check (by code, not the model):** All 10 figures in the answer appear in the tool results or your question.

**What this run changed (by code, not the model):**

- Nothing.
