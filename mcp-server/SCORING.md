# TB scoring model

Fixed rules that turn published TB data into a verdict a state programme head can act on. The rules run in code ([scoring.py](scoring.py)), so the same data always gives the same verdict. The language model only explains the result.

**Status:** the finding and curing cut-offs were chosen by Abhijeet on 26 December 2026. Items marked *proposed* are still open to review.

## Three questions, kept apart

| Question | How it is answered | Basis |
|---|---|---|
| How well is the programme run? | The official TB score out of 100, as published | India TB Report 2024 |
| Is it working? | Two gates: finding patients **and** curing them. Both must pass | Cut-offs below |
| Is it ahead of similar places? | The official score against the median of the other states in its group, with its rank | Programme's 2019 state groups |

A single number would let high volume hide poor outcomes. In 2023 Kerala reached 99% of its notification target, but 81.8% of its earlier cohort was treated successfully, so it passes one gate and fails the other.

| | Behind peers | Ahead of peers |
|---|---|---|
| **Both gates pass** | Learn and improve | Sustain and replicate |
| **A gate fails** | Urgent intervention | Redesign strategy |

## Cut-offs

| Gate | Cut-off | Where it comes from |
|---|---|---|
| Finding: notified / target | 90% | Our choice: no source gives a pass mark. The target itself is 100%, and India reached 92.4% in 2023 |
| Curing: treatment success | 85% | TB Mukt Panchayat criterion. The National Strategic Plan aimed for 88% in 2023 and above 90% from 2024 |
| Smallest group to judge | 100 patients (*proposed*) | Statistical caution: in a tiny group, one patient moves the percentage a lot |

What changes if the cut-offs move (35 states and UTs get a verdict; Lakshadweep is too small):

| Finding | Curing | Sustain | Learn | Redesign | Urgent |
|---|---|---|---|---|---|
| **90** | **85** | 11 | 3 | 7 | 14 |
| 90 | 88 | 5 | 2 | 13 | 15 |
| 95 | 85 | 9 | 1 | 9 | 16 |
| 100 | 88 | 2 | 0 | 16 | 17 |

## Our own score

The official score decides ahead or behind. Ours is worked out from the published tables, for two reasons: it shows which indicator pulls a state down, and it can score districts and blocks, which have no published score. When the two differ by more than 5 points, the page says so and why.

| Indicator | Weight | Calculation | 2023 target | Report table (page) |
|---|---|---|---|---|
| Notification | 20 | Notified / target | 100% | 1.2 (156) |
| Treatment success | 15 | Successful / notified a year earlier | 88% | 3.3 (191) |
| Drug-resistant TB treated | 15 | Started / diagnosed | none found | 4.9 (234) |
| HIV status known | 10 | Known / notified | 95% | 2.1 (168) |
| Drug sensitivity test | 10 | Rifampicin result / 70% of notified | 100% of that benchmark | 4.7 (229) |
| Ni-kshay Poshan paid | 10 | Paid at least once / eligible | 90% | 9 (278) |
| Child contacts on preventive treatment | 5 | Started / eligible, under 5 | none found | 7.2 (251) |
| People with HIV on preventive treatment | 5 | Not published by state | | |
| Budget spent | 10 | Not published by state | | |

- Each indicator is capped at 100%, then weighted.
- Published indicators cover 85 of the 100 points. The score is rescaled to 100 and always shows how much weight it rests on. A missing value is never counted as zero.
- **Check against the official score:** the 2023 report publishes a TB score for each state. Ours has a correlation of 0.92 with it and differs by 2.2 points on average.

## Other levels

| Level | Method | Status |
|---|---|---|
| State | As above | Built, with 2023 data |
| District | Same weights; peers are districts in the same state | Rules built. No open data feed found |
| Block or TB unit | Leaves out drug-resistant treatment and budget, then rescales (*proposed*) | Rules built. No open data feed found |
| Gram panchayat | Pass or fail on the TB Mukt Panchayat criteria. Too small for a score | Rules built. Confirm criteria first |

Panchayat criteria differ between sources. The 2023 handbook lists at least 50 tests and at most 2 cases per 1,000 people; later papers list at least 30 tests and at most 1 case. The code uses the later ones.

**Impact is a separate question.** Bronze, silver, gold and TB-free status need a 20%, 40%, 60% and over 80% fall in incidence from 2015. That needs incidence estimates or surveys, so the model does not infer it from notifications.

## Change over time

The India TB Report 2023 gives finding and curing for 2022, so two years can be compared.

- **Change beyond peers** = the state's change, less the median change of its peer group. It fits with a decision having worked. It does not prove it.
- **A smaller target is flagged.** Madhya Pradesh rose from 76.0% to 87.9% on finding, but its target was cut from 245,000 to 210,000 and it found fewer patients.
- States that started within 4 points of yours in 2022 and then improved more are listed beside the leaders.

## Limits

- 2023 is the newest year with all these tables. Treatment success describes patients notified in 2022.
- Notification depends on how the target was set, and on how much testing is done.
- Death and success rates also reflect age, other illness and how completely deaths are reported. A failed gate is a reason to look closer, not proof of poor work.
- Peer groups come from a 2019 review. Ladakh is placed with the union territories (our assumption).
- **Karnataka: 76.25 official, 85.1 ours.** Its nutrition figure is incomplete in the report, so our score leaves it out and rests on 75 points. Counted as zero, ours would be 75.1, close to the official score. That may be the reason, but the report does not say. Until version 0.8.0 our score decided the verdict, and it wrongly put Karnataka ahead of its peers. By the official score it is 19th of 21 large states.
- Punjab's nutrition figure (5%) is printed that way in the report.

## Sources

- [India TB Report 2024](https://tbcindia.mohfw.gov.in/wp-content/uploads/2024/10/TB-Report_for-Web_08_10-2024-1.pdf), Central TB Division: all state data and the published TB score
- [TB Index indicators](https://ntep.in/node/1662/CP-ntep-tb-index-indicators): weights
- [State TB Score review, 2019](https://www.mohfw-dohfw.gov.in/static/uploads/2026/05/c7e35f57d48814e6e71d3dfff61684f0.pdf): weights, 70% drug-test benchmark, state groups
- [National Strategic Plan 2020–25, draft](https://tbcindia.mohfw.gov.in/wp-content/uploads/2023/05/090220211600NSP_2020_2025_Draft_V7_28th_Aug_20.docx): yearly targets (Table 9), award levels (Table 10)
- [TB Mukt Bharat Abhiyaan campaign 2026](https://tbcindia.mohfw.gov.in/wp-content/uploads/2026/03/TB-Mukt-Bharat-Abhiyan-Campaign-2026-v6.pdf): campaign indicators; it gives no state scores or pass marks
- [TB Mukt Panchayat handbook](https://tbcindia.mohfw.gov.in/wp-content/uploads/2023/05/956455182TB-Mukt-Panchayat-Handbook.pdf), [paper 1](https://pmc.ncbi.nlm.nih.gov/articles/PMC11096675), [paper 2](https://pmc.ncbi.nlm.nih.gov/articles/PMC13438253/): panchayat criteria

India TB Report 2023, Central TB Division, gives the 2022 figures in `data/states_2022.csv` (`tools/extract_tb_report_2023.py`).

`data/states_2023.csv` is rebuilt with `python tools/extract_tb_report.py <report.pdf>`. The count columns add up to the report's INDIA row, except the private-sector target for 2023, where the report's own total is 2,940 higher than its states.
