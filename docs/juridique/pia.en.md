# Privacy impact assessment (PIA) — BENEX ATHLETIC

**Draft for review by a lawyer. Do not publish as is.**

Version française : `efvp.fr.md`. This draft describes what the code does as of December 24, 2026. It does not
replace the assessment that the person in charge of the protection of personal information must sign (Law 25, s. 3.3).

## 1. Project assessed

BENEX ATHLETIC training platform: accounts, activity log, plans, coaching, athlete–coach messages, recovery
check-ins, community (feed, clubs, challenges, events), moderation. Hosting, database provider and email sending: not
chosen yet. No active payment.

## 2. Information and people concerned

Each processing activity is detailed in the record (`record-of-processing.en.md`, entries T1 to T29). The points that
need the most care:

| Information                                                | Why it is sensitive                                                                       | Measure in place                                                                                                                                                                |
| ---------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Heart rate (T7)                                            | Health data                                                                               | Express “health” consent; visible to the person only; erased on withdrawal                                                                                                      |
| Recovery check-ins and health alerts (T18)                 | Health data (fatigue, sleep, words such as “douleur”, pain, in the notes)                 | Express “recovery” consent; the coach only sees average sleep and alerts; all erased on withdrawal                                                                              |
| Physiological measurements in the Performance Lab (T29)    | Health data, sometimes from a laboratory                                                  | Express “Performance Lab” consent; visible to the person only; values, notes and reports encrypted with a key kept outside the database; all erased on withdrawal               |
| GPS tracks (T5)                                            | Home location, habits                                                                     | The track is drawn in the browser; no latitude or longitude leaves the device                                                                                                   |
| Messages (T17)                                             | Private exchanges                                                                         | Thread limited to athlete and coach; every team access is logged                                                                                                                |
| Place and time of a club run (T20)                         | People who do not know each other meet there                                              | Shown only to the club's members, whose address is confirmed; a visitor reads only the title and the day; removing a person, blocking and reporting; a safety note on every run |
| Taking part in a challenge supported by a brand (T25, T26) | A company may want to know who runs, and a person may think they were left out of a prize | Totals only, from 5 people; no name passed on; the order of the draw is computed at random, and the team can redo it and compare; a reason is noted for each person set aside   |
| Minors (T2)                                                | Vulnerable people                                                                         | Minimum age per country checked at sign-up; date of birth not kept                                                                                                              |
| Activities imported from Strava                            | Strava API terms                                                                          | Never shared with members, left out of rankings, kept out of any artificial intelligence use                                                                                    |

## 3. Risks and measures

| Risk                                           | Measure in place                                                                                                                                                                                      | Still to do                                                         |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| A coach sees more than needed                  | Closed list of what the coach sees, told to the athlete before accepting; no email or profile                                                                                                         | Have the list reviewed                                              |
| A health alert is taken as medical advice      | The alert is a signal for the coach; nothing is presented as a diagnosis                                                                                                                              | Review the alert texts                                              |
| A team member reads messages without reason    | Log of reads and writes (`fil.lire`, `fil.ecrire`), kept 2 years                                                                                                                                      | Write the team's access rule                                        |
| A copy of the database is stolen               | Encrypted backups; measurements, reports and the second factor secret encrypted once more, with another key that neither the database nor its copies contain                                          | Name the two people who keep the keys                               |
| An estimate is taken for a certainty           | Every number says whether it is measured, declared or estimated; an estimated time gives its margin and its source, and nothing is estimated beyond 4.5 times the distance run; no diagnosis          | Review the Performance Lab texts                                    |
| Account theft                                  | Hashed passwords, optional second factor whose secret is encrypted, attempt limits                                                                                                                    | —                                                                   |
| Community abuse (harassment, fake clubs)       | Single report flow, reasoned decision, appeal; rate limits; confirmed address to create and to join a club; removal by the club's administration                                                      | —                                                                   |
| An invitation link travels outside the club    | Limited duration and number of places, hash only, can be removed; opening it signs nobody up and shows only the club's name and description; a person who was removed cannot come back through a link | —                                                                   |
| A sum lets someone guess a person's activities | Group challenge sums published from 5 participants, without names or a list; activities set aside counted by reason                                                                                   | Confirm the threshold of 5                                          |
| A brand learns who takes part                  | No name in its space; numbers hidden under 5 people; accesses opened one by one by the team, and closed when the agreement ends                                                                       | Plan a confidentiality clause in the signed agreement               |
| A contest opens before it is ready             | Server setting and 6 written validations, checked when it opens and before each real draw                                                                                                             | Legal opinion, retention of real draws, information given to people |
| Keeping data too long                          | Retention periods in appendix A of the record, automatic purge                                                                                                                                        | Decide retention for ended coaching and inactive accounts           |
| Communication outside Quebec                   | None today                                                                                                                                                                                            | Assess the host and email provider before choosing                  |

## 4. Provisional conclusion

The technical measures cover the main known risks. Public opening waits for: choosing and assessing providers,
who keeps the encryption keys, the retention periods still open, review of the consent texts and the policy,
and the signature of this assessment.
