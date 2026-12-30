# RUNAX Record of Processing Activities — draft

> **Draft for review by a lawyer. Do not publish as is.**
> Working version of December 24, 2026, name updated on December 27, 2026, written from what the code does. It follows Article 30 of the GDPR and also
> serves as an inventory for Quebec's Law 25 (policies and practices, s. 3.2). Passages marked `[TO BE COMPLETED: …]`
> are for RUNAX to fill in. French version: `registre-traitements.fr.md`, which prevails.
>
> **Status**: no processing is in production. The record describes what the service will do when it opens; it is
> updated with each new processing activity or change to one.

## 1. Identification

| Item                                                       | Value                                                                     |
| ---------------------------------------------------------- | ------------------------------------------------------------------------- |
| Controller                                                 | `[TO BE COMPLETED: legal name, address, NEQ]`                             |
| Person in charge of the protection of personal information | `[TO BE COMPLETED: name, title, email]` (Law 25, s. 3.1)                  |
| Representative in the European Union or the United Kingdom | `[TO BE DECIDED: required if RUNAX targets people in those countries]`    |
| Data protection officer                                    | `[TO BE DECIDED: probably not required (GDPR, Art. 37), to be confirmed]` |
| Date the record was created                                | December 13, 2026                                                         |

## 2. Overview

| No. | Processing activity                     | Main legal basis (GDPR)                                                            | Sensitive data                |
| --- | --------------------------------------- | ---------------------------------------------------------------------------------- | ----------------------------- |
| T1  | Accounts and sign-in                    | Contract (6(1)(b))                                                                 | No                            |
| T2  | Minimum age check                       | Legal obligation (6(1)(c); Art. 8)                                                 | No (date not kept)            |
| T3  | Sign-in sessions                        | Contract                                                                           | No                            |
| T4  | Account emails                          | Contract; legal obligation (moderation notice); consent (club or challenge notice) | No                            |
| T5  | Training log                            | Contract                                                                           | No                            |
| T6  | Saved plans                             | Contract                                                                           | No                            |
| T7  | Heart rate                              | Explicit consent (9(2)(a))                                                         | **Yes: health data**          |
| T8  | Record of consents                      | Legal obligation (7(1))                                                            | No                            |
| T9  | Community                               | Contract                                                                           | No                            |
| T10 | Reports and moderation                  | Legal obligation; legitimate interest (6(1)(f))                                    | No                            |
| T11 | Team log and deletion log               | Legal obligation (5(2): accountability)                                            | No                            |
| T12 | Coaching                                | Contract                                                                           | No                            |
| T13 | Attempt limits                          | Legitimate interest (security, Art. 32)                                            | No                            |
| T14 | Backups and restore                     | Legitimate interest; security obligation (Art. 32)                                 | Depending on database content |
| T15 | Requests received (contact, rights)     | Legitimate interest; legal obligation                                              | Depending on the request      |
| T16 | Privacy incident notices                | Legal obligation (6(1)(c); Art. 34)                                                | No                            |
| T17 | Athlete–coach messages                  | Contract; legitimate interest for the log (6(1)(f))                                | No                            |
| T18 | Recovery check-ins and alerts           | Explicit consent (9(2)(a))                                                         | **Yes: health data**          |
| T19 | Training load and reminders             | Contract                                                                           | No                            |
| T20 | Clubs, challenges and events            | Contract                                                                           | No                            |
| T21 | Second factor                           | Contract; security obligation (Art. 32)                                            | No                            |
| T22 | Runner profile and Academy              | Contract                                                                           | No                            |
| T23 | Group challenges                        | Contract                                                                           | No                            |
| T24 | Connected services (test only)          | Contract                                                                           | No                            |
| T25 | Partners of a challenge and their codes | Contract; legitimate interest for the totals                                       | No                            |
| T26 | Draws                                   | Legitimate interest (trials); contract (contests)                                  | No                            |
| T27 | Partnership requests                    | Consent                                                                            | No                            |
| T28 | Team indicators                         | Legitimate interest (6.1.f)                                                        | No                            |
| T29 | Requests signalling interest in a camp  | Consent                                                                            | No                            |
| T30 | Race goals                              | Contract                                                                           | No                            |
| T31 | Performance lab and engines             | Contract                                                                           | No (open point)               |
| T32 | Organisations (space closed, no data)   | Consent                                                                            | No                            |

## 3. Records

### T1 — Accounts and sign-in

| Heading       | Content                                                                                                                                                                                                                                                                   |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Purpose       | Create an account, sign in, edit, export and delete it                                                                                                                                                                                                                    |
| Data subjects | Members                                                                                                                                                                                                                                                                   |
| Data          | Username, email, password hash (scrypt, random salt), country or region, minimum age applied, email language, optional bio (300 characters at most), public profile or not, dates of creation, policy acceptance and address confirmation, version of the policy accepted |
| Source        | The person                                                                                                                                                                                                                                                                |
| Recipients    | The person; signed-in members see the username, and the profile if public; the RUNAX team for moderation                                                                                                                                                                  |
| Retention     | As long as the account exists; deleted with it                                                                                                                                                                                                                            |
| Security      | Password of at least 12 characters, hash only; the answer does not reveal whether an email has an account; export without password or session hash                                                                                                                        |
| Code          | `lib/serveur/comptes.ts`, `lib/domain/comptes.ts`                                                                                                                                                                                                                         |

### T2 — Minimum age check

| Heading       | Content                                                                                                                      |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Purpose       | Refuse sign-up by a person under the minimum age of their country (13 to 16; 14 in Quebec)                                   |
| Data subjects | People signing up                                                                                                            |
| Data          | Date of birth (used once, never kept), country or region; only the country and the minimum age applied stay with the account |
| Retention     | Date of birth: not kept. Country and minimum age: as T1                                                                      |
| Code          | `lib/domain/age.ts`, `lib/domain/comptes.ts`; rules: `minors-policy.en.md`                                                   |

### T3 — Sign-in sessions

| Heading   | Content                                                                                                                                                                              |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Purpose   | Keep the person signed in                                                                                                                                                            |
| Data      | Browser side: random token in the `runax-session` cookie (HttpOnly). Server side: SHA-256 hash of the token, account identifier, creation and expiry dates. No IP address, no device |
| Retention | 30 days at most; scheduled purge                                                                                                                                                     |
| Code      | `lib/serveur/sessions.ts`, `lib/serveur/cookie-session.ts`                                                                                                                           |

### T4 — Account emails

| Heading   | Content                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Purpose   | Confirm the address, allow choosing a new password, warn of a password change, confirm a new address and warn the previous one, let the previous one restore itself (“This wasn’t me”) and warn the replaced address, notify a moderation decision. If the person asked for it in their settings, also tell them about a change, a cancellation or a reminder in their clubs and challenges, or about new rules, without naming anything: one message per hour at most, stopped as soon as the box is unticked                                                                                                                                                                           |
| Data      | Sending queue: template, account identifier, dates, status, number of attempts, error code; **neither the text, nor the token, nor the address**, except for the notice sent to the previous address after a change and the one sent to the address replaced by a restoration, which keep it until they are sent. At sending time, the task reads the account's address (or the new address awaiting confirmation) and language. Links: token hash, type, expiry and use dates; the restoration link also keeps the address it restores, and that address stays reserved for the account while the link is valid. Account: requested new address and request date, until it is confirmed |
| Processor | Amazon SES, Canada (Central) region, Montreal — **planned, not enabled**: no real email is sent until sending is authorised                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Retention | Links: 60 minutes (password), 48 hours (address), 24 hours (new address) or 7 days (restore the previous one), then removed. Unconfirmed new address: 2 days at most. Address the account left: until its notice is sent, then 7 days after a change. Record of processed emails: 30 days                                                                                                                                                                                                                                                                                                                                                                                                |
| Code      | `lib/serveur/file-courriels.ts`, `lib/serveur/securite-compte.ts`, `lib/serveur/courriel/`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |

### T5 — Training log

| Heading    | Content                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Purpose    | Keep the person's activity log and show them its recap, by month or by year                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Data       | Date, type, sport, terrain, title, distance, duration, elevation gain, notes, shoes (name, kilometers, pair worn; seen by the person only), origin (typed, imported file or live tracking), sharing (private by default); for an activity read from a file or tracked live, start time and the device's time zone, which only the person sees, drawing of the route without coordinates, made in the browser. The recap is calculated each time it is opened, with no copy; its image is drawn in the browser. **No GPS position, no file** |
| Recipients | The person; signed-in members for a shared activity; the team for a shared activity, or a private one that is the subject of an open report                                                                                                                                                                                                                                                                                                                                                                                                 |
| Retention  | As long as the account exists                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Code       | `lib/serveur/journal.ts`, `lib/domain/sorties.ts`, `lib/serveur/recap.ts`, `lib/serveur/equipement.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                      |

### T6 — Saved plans

| Heading   | Content                                                                                                                                                                                                                                                                                                                                                                                       |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Purpose   | Keep the example plans the person generates, and show them in their calendar                                                                                                                                                                                                                                                                                                                  |
| Data      | Settings entered and example plan, 10 at most per account; first day of the plan, if the person places it in their calendar (the coach does not see it); "example, to be validated" notice; performance chosen as the reference pace (distance, time, day, source), earlier choices and, while followed by a coach, the request made to the coach, who only reads its distance, time and date |
| Retention | As long as the account exists                                                                                                                                                                                                                                                                                                                                                                 |
| Code      | `lib/serveur/plans-enregistres.ts`, `lib/serveur/references-allure.ts`; tests: `tests/partages/references-allure.ts`                                                                                                                                                                                                                                                                          |

### T7 — Heart rate (health data)

| Heading     | Content                                                                                                           |
| ----------- | ----------------------------------------------------------------------------------------------------------------- |
| Purpose     | Show the person the heart rate of their imported activities                                                       |
| Legal basis | Explicit consent (GDPR, Art. 9(2)(a)); express consent for sensitive information (Law 25, s. 12). Text in annex B |
| Data        | Average and maximum heart rate from an imported file (25 to 250 bpm). Never for a typed entry                     |
| Recipients  | **The person only**: not members, coaches, the team or the assistant                                              |
| Retention   | As long as consent is active and the account exists; erased immediately when consent is withdrawn                 |
| Code        | `lib/domain/consentements.ts`, `lib/serveur/journal.ts`; tests: `tests/partages/conformite.ts`                    |

### T8 — Record of consents

| Heading   | Content                                                                                                                |
| --------- | ---------------------------------------------------------------------------------------------------------------------- |
| Purpose   | Prove each specific consent (health data, coaching liability notice)                                                   |
| Data      | Type, version and language of the text read, date given, date withdrawn (withdrawal dates the line without erasing it) |
| Retention | As long as the account exists                                                                                          |
| Code      | `lib/serveur/consentements.ts`                                                                                         |

### T9 — Community

| Heading    | Content                                                                                                                                                                              |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Purpose    | Share activities, react, comment, block                                                                                                                                              |
| Data       | Shared activities, kudos, comments (500 characters at most), blocks, public profile; after a backup is restored, the date a comment was suspended                                    |
| Recipients | Signed-in members, except where either has blocked the other; nothing is visible without signing in. A suspended comment: its author only, and the team if an open report targets it |
| Retention  | As long as the account exists; a comment or kudos goes with its author's account. A suspended comment stays until its author restores or erases it                                   |
| Code       | `lib/domain/communaute.ts`, `lib/serveur/communaute.ts`                                                                                                                              |

### T10 — Reports and moderation

| Heading            | Content                                                                                                                                                                                                                                                                                                                                                      |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Purpose            | Receive reports, remove content that breaks the rules or take a measure on a profile (username replaced, description removed) with a reasoned decision, allow appeals, inform the person who reported                                                                                                                                                        |
| Legal basis        | EU Digital Services Act (Arts. 16, 17, 20); legitimate interest: members' safety                                                                                                                                                                                                                                                                             |
| Data subjects      | Content authors, members whose profile is concerned, people who report                                                                                                                                                                                                                                                                                       |
| Data               | Report: reason, details, content concerned, opening and closing dates. Decision: content concerned, rule, explanation, date, status; for a profile, removed username and username given, removed description. Appeal: text, answer, dates. Email language of the person concerned, shown to the team so that it writes in a language that person understands |
| Recipients         | The team; the person concerned reads the decision, never the name of the person who reported; the person who reported only sees what happened                                                                                                                                                                                                                |
| Retention          | Closed report: 1 year after closure. Decision in force: as long as the author's account exists. Lifted decision: 1 year after being lifted, unless an appeal is pending. Removed username: as long as the decision is in force. Removed description: until the appeal is answered, or 6 months without an appeal. Open report: never purged                  |
| Automated decision | None: every decision is made by a person                                                                                                                                                                                                                                                                                                                     |
| Code               | `lib/domain/moderation.ts`, `lib/serveur/moderation.ts`                                                                                                                                                                                                                                                                                                      |

### T11 — Team log and deletion log

| Heading   | Content                                                                                                                                                                                                                                                    |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Purpose   | Keep a record of sensitive decisions (moderation, appeals, coach role, assignments, account deletion, sending of an incident notice); prove a deletion and apply it again after a restore                                                                  |
| Data      | Action, date, identifier and role of the person acting, type and identifier of the object, report handled. **No typed text, username or email**. At each account deletion, a tagged line is also written to the server log (internal identifiers and date) |
| Retention | Team log: 2 years. Server log: according to the host, at least 35 days `[TO BE SET at the host]`                                                                                                                                                           |
| Code      | `lib/domain/audit.ts`, `lib/serveur/audit.ts`, `lib/serveur/journal-suppressions.ts`                                                                                                                                                                       |

### T12 — Coaching

| Heading    | Content                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Purpose    | Allow a coach appointed by the team to write programmes for an athlete who accepted them                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Data       | Coach role; assignment (coach, athlete, status, dates); free-text programmes (draft, published, archived); pace changes suggested on a plan, with their reason, the athlete's answer and the paces before and after; acceptance of the liability notice (in record T8)                                                                                                                                                                                                                                                                                                                                                     |
| Recipients | The coach sees the athlete's username, their own programmes, the logged sessions (title, date, distance, duration, pace, elevation, effort), saved plans, training alerts (record T19) and the track drawing if one was kept; never the email, heart rate, notes, runner profile, activities imported from Strava, latitude or longitude. The athlete sees published programmes, and is told what the coach will see before accepting the coaching. They see nothing from before the current follow-up, except the categories the athlete chose (log, plans, tests, goal, sleep); the choice is dated and can be withdrawn |
| Retention  | As long as the accounts exist `[TO BE DECIDED: retention of ended assignments and archived programmes]`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Code       | `lib/domain/coaching.ts`, `lib/serveur/coaching.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |

### T13 — Attempt limits

| Heading   | Content                                                                                                                                                                                                                                                                         |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Purpose   | Prevent password guessing and form abuse                                                                                                                                                                                                                                        |
| Data      | SHA-256 hash of the counted key: IP address (passed on by the host's proxy), email entered or account identifier, depending on the form; time of each accepted attempt. A hash of an IP address can be recovered by trial: the data is pseudonymised, not anonymous             |
| Location  | With PostgreSQL, unlogged table `limitation_tentatives`, shared by the instances. RUNAX's encrypted copies keep only its structure; PostgreSQL does not copy it to a standby server and empties it after a crash. With the JSON file, process memory, never written to the file |
| Retention | One hour at most: the planned task deletes older attempts every minute                                                                                                                                                                                                          |
| Code      | `lib/serveur/limitation.ts`, `lib/serveur/depots/`, `db/migrations/0008_limitation_tentatives.sql`, `lib/actions/`                                                                                                                                                              |

### T14 — Backups and restore

| Heading   | Content                                                                                                                                                     |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Purpose   | Be able to restore the service after a failure or an error                                                                                                  |
| Data      | Full copy of the database except the attempt count (T13), encrypted (AES-256-GCM); the plain-text manifest only contains table names, row counts and hashes |
| Processor | `[TO BE COMPLETED: storage of copies]`, planned in Montreal; backups by the database provider (14 days planned)                                             |
| Retention | 30 days, then rotation; the 7 most recent always kept. After a restore, account deletions made since the copy are applied again before the service resumes  |
| Code      | `scripts/sauvegarde.ts`, `lib/serveur/sauvegarde/`, `docs/sauvegardes.md`                                                                                   |

### T15 — Requests received

| Heading   | Content                                                                                                                                                                       |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Purpose   | Answer messages sent to the contact address and requests to exercise rights                                                                                                   |
| Data      | What the person writes, their email address                                                                                                                                   |
| Retention | `[TO BE DECIDED: for example, duration of the request plus 1 year to keep proof of it]`                                                                                       |
| Note      | There is no contact form: messages arrive in the `CONTACT_EMAIL` mailbox, outside the platform. Receiving: `docs/procedures/demandes-droits.md`, section 2 (draft, in French) |

### T16 — Privacy incident notices

| Heading    | Content                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Purpose    | Notify the people affected by a confidentiality incident that presents a risk of serious injury (Law 25) or a high risk (GDPR, Art. 34)                                                                                                                                                                                                                                                                                                                |
| Data       | Text of the notice, written by the team in French and English, the same for everyone notified, **with no information about any person**; accounts concerned: all, or a list of account identifiers, emptied when the notice is sent; dates and number of messages. One message per account in the sending queue (T4), which reads the account's address and language at sending time. The data export of a notified account includes the text received |
| Recipients | The RUNAX team; each person notified receives the text in the language of their emails                                                                                                                                                                                                                                                                                                                                                                 |
| Processor  | The one of T4 (email sending)                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Retention  | Text: 60 days after sending; a version prepared but never sent: 7 days. The incident register, kept outside the platform, keeps a copy                                                                                                                                                                                                                                                                                                                 |
| Code       | `lib/domain/avis-incident.ts`, `lib/serveur/avis-incident.ts`, `app/administration/avis/`; procedure: `docs/procedures/incidents-confidentialite.md`, section 3.4 (in French)                                                                                                                                                                                                                                                                          |

### T17 — Athlete–coach messages

| Heading    | Content                                                                                                                                                                                                                                  |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Purpose    | Let the athlete and their coach talk in a private thread; let the team step in when needed                                                                                                                                               |
| Data       | Author, text (2,000 characters at most), date; alert code for an automatic message sent when the coach confirms an alert; in log T11, each read or write by the team in a thread (actions `fil.lire` and `fil.ecrire`), without the text |
| Recipients | The athlete and their coach; the team, whose every access is logged; a team message shows as coming from the team                                                                                                                        |
| Limits     | 60 messages per hour per account                                                                                                                                                                                                         |
| Retention  | As long as both accounts exist; automatic messages citing a health alert are erased when the “recovery” consent is withdrawn                                                                                                             |
| Code       | `lib/serveur/suivi.ts`, `lib/actions/messages.ts`                                                                                                                                                                                        |

### T18 — Recovery check-ins and health alerts (health data)

| Heading             | Content                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Purpose             | Let the person note fatigue and sleep, and warn their coach of signs of overload                                                                                                                                                                                                                                                                                                                                                               |
| Legal basis         | Explicit consent (GDPR, Art. 9(2)(a)); express consent for sensitive information (Law 25, s. 12). Text in appendix B                                                                                                                                                                                                                                                                                                                           |
| Data                | Check-in: fatigue, sleep duration and quality, note. Health alerts calculated from these check-ins and the load of the sessions, or from words searched, in French only, in the “How it felt” or “Notes” fields of a run (“douleur”, “blessure”, “tendinite”, “épuisé”: pain, injury, tendinitis, exhausted). Nothing is kept or calculated without consent; a new check-in or a new alert requires consent to the current version of the text |
| Recipients          | The person; their coach only sees the average sleep duration and the alerts, never check-in details or notes; the team, only if it opens the thread where an automatic message quotes an alert (access logged, record T17)                                                                                                                                                                                                                     |
| Automated decisions | None: an alert is only a signal; it goes to the coach, who decides whether to write. Nothing is presented as a diagnosis                                                                                                                                                                                                                                                                                                                       |
| Retention           | As long as consent is given; on withdrawal, check-ins, health alerts and automatic messages citing them are erased. Alerts: see appendix A                                                                                                                                                                                                                                                                                                     |
| Code                | `lib/domain/consentements.ts`, `lib/domain/pilotage.ts`, `lib/serveur/pilotage.ts`, `lib/serveur/recuperation.ts`; tests: `tests/partages/protection-donnees.ts`                                                                                                                                                                                                                                                                               |

### T19 — Training load and reminders

| Heading    | Content                                                                                                                                                                                                                                                                                                                                                     |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Purpose    | Calculate the week's load and warn of a rise that is too fast; remind the person to log sessions                                                                                                                                                                                                                                                            |
| Data       | Weekly summaries, training alerts (rising load, repeated high effort, no session in 7 days while a programme is published), reminders, calculated from logged sessions when the person opens My space or their coach opens their follow-up. The scheduled task only handles accounts followed by a coach or that asked for a reminder, at most once an hour |
| Recipients | The person and, if followed, their coach                                                                                                                                                                                                                                                                                                                    |
| Retention  | See appendix A                                                                                                                                                                                                                                                                                                                                              |
| Code       | `lib/domain/charge.ts`, `lib/serveur/pilotage.ts`                                                                                                                                                                                                                                                                                                           |

### T20 — Clubs, challenges and events

| Heading    | Content                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Purpose    | Let members group together, challenge each other, announce runs and be told what changes in them                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Data       | Name, description, dates, place and time entered by the creator; memberships, roles and sign-ups. In a club: posts; replies to runs (yes, maybe or no); invitations (hash of the link, expiry, number of places, author); removals from the club (person and date); notifications (type, date, run or club concerned, without text) and their settings. Rankings and consistency calculated from shared activities, without activities imported from Strava. Who actually came to a run is never recorded. Confirmed address required to create, and to join a club                                  |
| Recipients | Public club: anyone, even without an account, reads its name, its description, the title and day of its upcoming runs, and the number of its members from 5. Club members: also the place and time of the runs, usernames, roles, posts, “yes” and “maybe” replies, and the number of weeks with a shared run, over the last four. The club's administration: also removals and invitations. Holder of an invitation link: the club's name and description. Open challenges and events: signed-in members, except content hidden by moderation and blocks; a club challenge is for club members only |
| Limits     | Per hour: 10 creations (club, challenge, event or club run), 60 joins or sign-ups, 10 posts and 120 other club actions. 500 members per club and 20 open invitations at most; names that reuse the site's name are refused                                                                                                                                                                                                                                                                                                                                                                           |
| Retention  | As long as the creator keeps the content. When the person responsible leaves, the club passes to the member with the highest role, then to the longest-standing one; with no other member, it leaves with the account. The runs proposed to a club stay with it, with no link to the person who left; their posts, invitations and replies leave with them. Notifications: 90 days; replies: 90 days after the run; invitations: until they expire, 30 days at most                                                                                                                                  |
| Code       | `lib/domain/social.ts`, `lib/domain/clubs.ts`, `lib/domain/avis.ts`, `lib/serveur/social.ts`, `lib/serveur/clubs.ts`, `lib/serveur/sorties-club.ts`, `lib/serveur/avis.ts`                                                                                                                                                                                                                                                                                                                                                                                                                           |

### T21 — Second factor

| Heading    | Content                                                                                                                                                                                |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Purpose    | Protect sign-in with a one-time code, if the person turns it on                                                                                                                        |
| Data       | Authenticator app secret, kept as is in the database `[TO BE SETTLED: encrypt it with a key kept outside the database]`; backup codes as a hash, each works only once; activation date |
| Recipients | Nobody: this data is never shown to the team; the export only says whether the second factor is on                                                                                     |
| Retention  | Until it is turned off or the account is deleted                                                                                                                                       |
| Code       | `lib/serveur/comptes.ts`                                                                                                                                                               |

### T22 — Runner profile and Academy

| Heading    | Content                                                                                                             |
| ---------- | ------------------------------------------------------------------------------------------------------------------- |
| Purpose    | Suggest Academy modules suited to the person, tell them what they have read and correct their quizzes               |
| Data       | Discipline, goal, level, volume, availability, history; modules read; quiz attempts (answers chosen, result, dates) |
| Recipients | The person only: neither the coach nor the team has a page showing them                                             |
| Retention  | As long as the account exists; the person can erase their quiz attempts earlier                                     |
| Code       | `lib/domain/onboarding.ts`, `lib/domain/academie.ts`, `lib/serveur/academie.ts`                                     |

### T23 — Group challenges

| Heading            | Content                                                                                                                                                                                                                                                                                                                                                                          |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Purpose            | Add up the distances of the people taking part to reach a shared goal, tell each of them whether their week is complete, and let them know about the start, a completed week or new rules; about a week to finish, only if they ask                                                                                                                                              |
| Data               | Joining and leaving (dates, version and language of the rules read); for each activity in the period: distance counted or reason for exclusion; completed weeks, fixed when the week closes; notifications (type, date, challenge and week concerned, without text) and their settings. Private activities count in the sum, without names or routes; those from Strava never do |
| Recipients         | The person, for their own lines. Public: sums only, from 5 participants. Team: the same sums without this threshold, the number of people who left and the number of activities set aside by reason, without any name, except the username of people drawn (T26). Brand that supports the challenge: T25                                                                         |
| Limits             | Confirmed address to join; 60 actions per hour; no ranking; prizes and draws: T26                                                                                                                                                                                                                                                                                                |
| Automated decision | An activity is counted or set aside by the published rules; the reason is shown to the person, who can correct the activity. No effect outside the challenge                                                                                                                                                                                                                     |
| Retention          | As long as the account exists; notifications: 90 days, or until the person leaves the challenge. When the person leaves or deletes the account, the kilometres of open weeks leave the total; those of closed weeks stay in a sum that points to no one                                                                                                                          |
| Code               | `lib/domain/campagnes.ts`, `lib/domain/contributions.ts`, `lib/serveur/campagnes.ts`, `lib/serveur/contributions.ts`, `lib/serveur/avis-challenges.ts`; tests: `tests/partages/campagnes-serveur.ts`                                                                                                                                                                             |

### T24 — Connected services

| Heading               | Content                                                                                                                                                                                                                                                                              |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Purpose               | Receive in the training log the activities of a service the person links to their account. Today only one connector exists, for testing: it is closed in production and only receives made-up data                                                                                   |
| Data                  | Account with the service, dates when access was opened and removed; for each activity: identifier, title, sport, start time, time zone, duration, distance, elevation gain. No position and no heart rate                                                                            |
| Recipients            | The person. Team: numbers of messages and, for those that failed, their kind and dates, without knowing who they come from or what they describe                                                                                                                                     |
| Limits                | Signed messages, 64 KB at most, kept only once; 30 connection changes per hour; what the person corrected or deleted always wins                                                                                                                                                     |
| Retention             | The connection and the activities received: as long as the account exists, or until the person deletes them. The content of a message: until it is processed; its trace: 30 days. The identifier of a deleted activity: as long as the account exists, so that it does not come back |
| Before a real service | Its approval and terms, encrypted tokens, privacy impact assessment, informing the person before linking                                                                                                                                                                             |
| Code                  | `lib/domain/connecteurs.ts`, `lib/serveur/connexions.ts`, `lib/serveur/receptions.ts`; tests: `tests/partages/connecteurs-serveur.ts`; contract: `docs/connecteurs.md`                                                                                                               |

### T25 — Partners of a challenge and their codes

| Heading    | Content                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Purpose    | Name the brand that supports a challenge, give its codes to the people who joined, and tell it what its support becomes, in totals only                                                                                                                                                                                                                                                                                     |
| Data       | Codes read: which one, by which account, when. An account's access to a brand's space: date, and team member who opened it. From the brand: name, website, texts, date and reference of the signed agreement, prizes, codes, number of uses it reports                                                                                                                                                                      |
| Recipients | The person, for their codes. Brand: totals, from 5 people (sign-ups, active people, activities, kilometres, completed weeks, codes read); never a name, a username, an address, an activity or health data. Team: how many times a code was read, without knowing by whom, and the username of the accounts that have access to a brand. Public: the brand and its text, once the agreement is signed and the text approved |
| Limits     | Confirmed address to open an access; accesses closed when the agreement ends; 60 actions per hour. Page visits and purchases are not measured                                                                                                                                                                                                                                                                               |
| Retention  | Codes read: as long as the account exists. Access: until it is closed, the agreement ends or the account is deleted. A brand's file: `[TO BE DECIDED: how long after the agreement ends]`                                                                                                                                                                                                                                   |
| Code       | `lib/domain/partenaires.ts`, `lib/serveur/partenaires.ts`; tests: `tests/partages/partenaires-serveur.ts`; rules: `docs/partenaires.md`                                                                                                                                                                                                                                                                                     |

### T26 — Draws

| Heading            | Content                                                                                                                                                                                                                                 |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status             | No real contest can open without a server setting and 6 written validations: legal opinion, full rules, territories and age, confirmation of the prizes, complaints, personal information. The team can run trials, which give no prize |
| Purpose            | Choose at random who receives a prize, and be able to prove afterwards that the draw favoured nobody                                                                                                                                    |
| People             | People who joined and completed the week, from an admitted territory; not the team, not a coach, not an account of the brand                                                                                                            |
| Data               | Per draw: week, key of the order, number of people and hash of their list (the list is not kept), rules applied, date, team member who ran it. Per person drawn: account, rank, prize, step, reason if set aside, last day to answer    |
| Recipients         | Team: the username of the people drawn. Brand, members and public: no name. The site notifies nobody; the person reads their draws in the export of their data                                                                          |
| Automated decision | The order is computed at random; a person on the team checks each person drawn before anything follows. `[TO BE CONFIRMED: information and recourse to provide (Law 25, s. 12.1; GDPR, Art. 22)]`                                       |
| Retention          | Trial: 30 days. Real draw: `[TO BE DECIDED with a lawyer before the first contest]`. When the account is deleted, its place stays, with no link to the person                                                                           |
| Code               | `lib/domain/concours.ts`, `lib/serveur/concours.ts`, `lib/serveur/tirage.ts`; tests: `tests/partages/concours-serveur.ts`; formula: `docs/partenaires.md`                                                                               |

### T27 — Partnership requests

| Heading    | Content                                                                                                              |
| ---------- | -------------------------------------------------------------------------------------------------------------------- |
| Purpose    | Study a brand's request and reply to it                                                                              |
| People     | People who write for a company, without an account                                                                   |
| Data       | Company, name, email address, message, language, version of the agreement read, date, state (new or handled)         |
| Recipients | The team only. The site sends no email                                                                               |
| Limits     | Express agreement, box unticked at first (annex B); 5 requests per hour and per IP address, 40 per hour in all (T13) |
| Retention  | 12 months after it is received, or less if the person asks for deletion                                              |
| Code       | `lib/serveur/partenaires.ts`, `lib/actions/partenaires.ts`, `components/partenaires/FormulaireDemande.tsx`           |

### T28 — Team indicators

| Heading    | Content                                                                                                                                                                                                                                                                                                 |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Purpose    | Know whether the service helps: do new accounts use it, do they come back, are the challenges alive                                                                                                                                                                                                     |
| People     | Everyone who has an account                                                                                                                                                                                                                                                                             |
| Data       | Read, never copied: account creation date, address confirmed or not; day of the log's activities, even private ones, and distance of the longest run of the day; completed weeks; number of codes read. No title, notes, username or address. Activities imported from Strava are left out when reading |
| Recipients | The team only, as numbers (`/administration/indicateurs`)                                                                                                                                                                                                                                               |
| Limits     | A proportion is shown only from five accounts up; no file to download; definitions in `docs/indicateurs.md` (in French)                                                                                                                                                                                 |
| Retention  | None: the calculation is done again each time                                                                                                                                                                                                                                                           |
| Code       | `lib/domain/indicateurs.ts`, `lib/serveur/indicateurs.ts`                                                                                                                                                                                                                                               |

### T29 — Requests signalling interest in a camp

| Item       | Content                                                                                                                                                                                                                                                 |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Purpose    | Know who is interested in a camp, and be able to write to them about it. Neither a registration, nor a booking, nor a payment                                                                                                                           |
| People     | Adults who have an account and a confirmed address; a minor does not send a request here                                                                                                                                                                |
| Data       | Camp, date of the request, language of the page, version of the consent read, version of the camp read, date on which the team noted that it wrote, date it was put on hold after a backup was restored. No free text, no health data, no date of birth |
| Recipients | The team only: username, email address, language and date. Each reading of the list is recorded in the log. No number is public                                                                                                                         |
| Limits     | Explicit consent and declaration of majority, boxes unticked at first (Annex B); withdrawal at any time, erased right away                                                                                                                              |
| Retention  | 90 days after the camp ends, is cancelled or is archived; right away when withdrawn or when the account is deleted                                                                                                                                      |
| Code       | `lib/domain/stages.ts`, `lib/serveur/stages.ts`; tests: `tests/partages/stages-serveur.ts`; rules: `docs/stages.md`                                                                                                                                     |

### T30 — Race goals

| Item       | Content                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Purpose    | Keep the races and personal goals the person prepares, count the days left and find the result again; build the person's career passport on display, from the log and these goals                                                                                                                                                                                                                                                                                                                                                    |
| Data       | Type (race or personal goal), optional name and note, date and time zone, distance, terrain, priority, target time, status, time achieved, linked activity from the log; 200 at most per account; strategies kept for a race, five at most: name, sections, climb, elevation profile without positions, goal time, planned and taken refuelling the person writes down; rehearsals for a race, twenty at most: activity from the log, what was tried (pace, refuelling, gear, course), what was taken, what the person takes from it |
| Recipients | The person only. A coach who follows the person reads the target race of the performance lab (date, distance, target time and entered time) if the person shares the "goal" category; never the name, the note or any other goal; never a strategy or a rehearsal                                                                                                                                                                                                                                                                    |
| Limits     | No goal is public or ranked. A time read from a linked activity stays in the log: it is not copied into the target race. The passport is neither kept nor shared; the document the person downloads leaves out their Strava activities. Refuelling notes lead to no calculation and no advice. A Strava activity cannot become a rehearsal. The form asks to write nothing about health, without being able to prevent it                                                                                                            |
| Retention  | As long as the account exists; each goal can be erased at any time, and an erased activity loses its link; a strategy is erased alone or with its goal; a rehearsal, alone, with its activity or with its goal                                                                                                                                                                                                                                                                                                                       |
| Code       | `lib/domain/objectifs.ts`, `lib/serveur/objectifs.ts`, `lib/serveur/strategies-course.ts`, `lib/serveur/repetitions-course.ts`, `lib/career/carriere.ts`, `lib/serveur/carriere.ts`; tests: `tests/partages/objectifs.ts`, `tests/partages/carriere.ts`, `tests/partages/strategies-course.ts`, `tests/partages/repetitions-course.ts`                                                                                                                                                                                               |

### T31 — Performance lab and engines

| Item               | Content                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Purpose            | Keep the tests, target race and laboratory measurements the person enters; derive a race estimate, pace zones and readings of their load; answer their questions with written rules                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Data               | Discipline and goal; planned sessions; target race, goal and result; tests (protocol, conditions, date, distance, duration, validation by the coach); speeds at both thresholds of a laboratory report; sessions the person shows their coach; notes written by the coach; temperature and wind they note for a run; kept comparisons, with their note; frozen reports of a period, with their title and note; questions put to the automatic coach and their answers, the last 40. Readings are calculated each time the page opens, without a copy. The recovery index reads the check-ins of record T18, under the same consent. **No heart rate, VO₂max, lactate or weight is asked for; no Strava data enters these calculations** |
| Recipients         | The person. During coaching, their coach reads the target race, the tests and the sessions they tick; anything from before the coaching, only if they share it. The coach also reads each report they share, without the note; they take it back whenever they want, and the end of the coaching, a block or the restoration of a backup closes it. Nobody else reads the laboratory measurements, the zones or the questions. No outside artificial intelligence service is called                                                                                                                                                                                                                                                     |
| Automated decision | None: an adjustment is proposed, never applied. An estimate is neither a diagnosis nor a promised time                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Open point         | Two threshold speeds are not treated here as health data: to be confirmed by a qualified person ([decision, in French](../science/mesures-laboratoire-decision.md))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Retention          | As long as the account exists; the person can delete a test, a measurement, a report or their questions at any time. A report keeps its figures if an activity is deleted afterwards                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Code               | `lib/serveur/performance-lab.ts`, `lib/serveur/mesures-lab.ts`, `lib/serveur/tests-terrain.ts`, `lib/serveur/intelligence.ts`; tests: `tests/partages/performance-lab-serveur.ts`, `tests/partages/mesures-lab.ts`, `tests/partages/tests-terrain.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |

### T32 — Organisations (space closed)

| Item       | Content                                                                                                                                                                    |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status     | The space is not open: no organisation, no member; its screens exist and stay closed. This processing starts only when it opens, after a legal review                      |
| Purpose    | Bring together the people a company, a school or a federation has invited                                                                                                  |
| People     | People who have an account and a confirmed address, and who accepted an invitation                                                                                         |
| Data       | Account, role, date of arrival; invitation and its expiry; log of arrivals, departures, roles and invitations. No free text                                                |
| Recipients | The people who administer or manage the organisation: username, role and date of arrival. The team reads numbers only                                                      |
| Limits     | The organisation reads neither the log, nor the health data, nor the messages, nor the coaching of a person. An invitation is valid for one account only; anyone can leave |
| Retention  | Membership: until departure or deletion of the account. Invitation: 14 days at most. Log: 12 months, without a name once the account is deleted                            |
| Code       | `lib/domain/organisations.ts`, `lib/serveur/organisations.ts`; tests: `tests/partages/organisations-serveur.ts`; rules: `docs/organisations.md`                            |

## 4. Processing done on the device, with no data received by RUNAX

These operations take place in the person's browser. RUNAX receives nothing; they are listed for transparency and for
the cookie analysis.

| Operation                                  | What stays on the device                                           | Duration                                                 |
| ------------------------------------------ | ------------------------------------------------------------------ | -------------------------------------------------------- |
| Reading a GPX, TCX or FIT file             | Nothing: the file is read in memory                                | While the page is open                                   |
| Choice to use positions, and privacy zones | `runax-confidentialite-gps` key in local storage                   | Until the person erases it                               |
| Cookie choice                              | `runax-temoins` key in local storage, with date and version        | 6 months, then asked again                               |
| Installable app                            | `runax-statique-v…` cache: public files, no personal data          | Until the next site version                              |
| Assistant search                           | Nothing: search among page titles, without artificial intelligence | —                                                        |
| Light or dark theme choice                 | `runax-theme` key in local storage                                 | Until the person changes theme or erases the site's data |

## 5. Planned processors

No contract is signed and no account has been created to date.

| Service             | Planned provider                    | Planned location    | Safeguards to obtain                                             |
| ------------------- | ----------------------------------- | ------------------- | ---------------------------------------------------------------- |
| Application hosting | `[TO BE COMPLETED]`                 | `[TO BE COMPLETED]` | Data processing agreement (GDPR, Art. 28); PIA if outside Quebec |
| Managed PostgreSQL  | `[TO BE COMPLETED]`                 | Montreal (Canada)   | Encryption, backups, data processing agreement                   |
| Sending emails      | Amazon SES, Canada (Central) region | Montreal (Canada)   | Data processing agreement; dedicated sending subdomain           |
| Storage of copies   | `[TO BE COMPLETED]`                 | Montreal (Canada)   | Encrypted copies, key kept elsewhere                             |

## 6. Open points

- Privacy impact assessment (PIA) before the public opening of accounts and the community, and before any
  communication outside Quebec (Law 25, ss. 3.3 and 17).
- Procedure for handling requests to exercise rights (time limits, identity check, answer).
- Confidentiality incident procedure and incident register (Law 25, ss. 3.5 to 3.8; GDPR, Arts. 33 and 34).
- Inactive accounts: no purge today; decide whether one is needed, with what delay and notice.
- Coaching: retention of ended assignments, archived programmes and messages from ended coaching.
- Second factor: encrypt the authenticator app secret with a key kept outside the database.
- Partners: how long a brand's file is kept after its agreement ends, and a confidentiality clause in that agreement.
- Real draws: retention, information given to people and recourse, to be decided before the first contest (T26).
- PIA: a draft exists (`pia.en.md`, `efvp.fr.md`); to be completed and reviewed before opening.
- Consent texts: to be reviewed; any change creates a new version and asks for consent again. The coaching notice
  says "Je reste seul juge de mon effort" (grammatically masculine in French): to be made gender-neutral ("Je reste
  juge de mon effort") in the next version.

## Annex A — Retention periods (single source: `lib/domain/conservation.ts`)

- Account, profile, activities, plans, consents and their history, moderation decisions about your content or your profile: as long as the account exists; deleted with it.
- Reports from your lab (figures for a period): until you delete them, or with the account; deleting an activity does not take it out of the figures of a report already created.
- Sign-in sessions (hash only): 30 days at most.
- Links sent by email (hash only): 60 minutes to choose a password, 48 hours to confirm the address, 24 hours to confirm a new address, 7 days to restore the previous one, then removed.
- New email address requested, not yet confirmed: 2 days at most, then removed; the account address changes only once it is confirmed.
- Email address the account left (change or restoration): until the notice addressed to it is sent; after a change, 7 more days, while the “This wasn’t me” link can restore it, then removed.
- Record of processed emails, without address or text: 30 days.
- Closed reports: 1 year after they are closed.
- Lifted moderation decisions (content restored or profile measure lifted): 1 year after they are lifted.
- Username and profile description removed by a moderation decision: the description, for the time allowed to appeal: 6 months without an appeal, or until the team answers it; the username, as long as the decision is in force, so that nobody can take it again.
- Log of team decisions and account deletions, without typed text: 2 years.
- Text of privacy incident notices, the same for everyone notified: 60 days after sending; a version prepared but never sent, 7 days.
- Weekly summaries of the coaching dashboard (rated sessions and load): 90 days after they are calculated.
- Session reminders created at your request: 90 days after they are created.
- Follow-up alerts (load, recovery) and the coach’s decision: 1 year after they are detected.
- Payment events received from Stripe (type and date, without amount or card): 90 days after they are received.
- Messages received from a service connected to your account (none is open today): 30 days after they are received; the activity they describe is erased as soon as the message is processed.
- Notifications from your clubs and your challenges (type and date, without text): 90 days after they are created.
- Answers to a club’s runs (yes, maybe or no): 90 days after the run.
- Club invitations (hash of the link only): until they expire, 30 days at most.
- Partnership requests received through the form (company, name, email address and message): 12 months after they are received, or less if the person asks for them to be deleted.
- Requests signalling interest in a training camp: 90 days after the camp ends, is cancelled or is archived, or right away if the person withdraws their request.
- Invitations to an organisation (space not open yet): until they expire, 14 days at most.
- Log of an organisation, with arrivals, departures, roles and invitations (space not open yet): 12 months; your name leaves it with your account.
- Trial draws made by the team, with no prize given: 30 days after the trial.
- Cookie choice, in your browser: 6 months, then asked again.
- Encrypted backup copies: 30 days, then removed by rotation; the 7 most recent are always kept.

## Annex B — Consent texts in force (source: `lib/domain/consentements.ts`)

The French text (annex B of the French record) and the English text share the same version. The site shows the text
in the language of the page, and each consent keeps the language of the text read with its version (record T8). The
English text is shown only if English is served; it remains to be reviewed by the lawyer before it is.

**Heart rate of my imported activities** (type `sante`, version 2026-12-27)

> I agree that RUNAX keeps the average and maximum heart rate of the files I import, to show it in my log. This is
> health data: it is visible only to me. Neither other members, nor coaches, nor the assistant see it, and it serves no
> other purpose. I can withdraw this consent at any time: the values already kept are then erased.

**Coaching liability notice** (type `avertissement-coaching`, version 2026-12-27)

> RUNAX coaching is sports guidance. It replaces neither medical advice, nor a diagnosis, nor a treatment. Before
> starting or increasing training, in case of pain, feeling unwell, illness, pregnancy or injury, I see a health
> professional. I remain the judge of my effort: I adapt or stop a session at the slightest doubt. The paces and plans
> proposed are benchmarks, to be validated with my coach.

**Recovery check-ins and health alerts** (type `recuperation`, version 2026-12-27)

> I agree that RUNAX keeps my recovery check-ins (fatigue, sleep duration and quality, note) and derives health alerts from them, together with my sessions and with French words such as “douleur” (pain) or “blessure” (injury) in the “How it felt” or “Notes” fields of my runs. This is health data. If a coach follows me, all they see of it is my average sleep duration and these alerts, never my answers or my notes. When they confirm an alert, an automatic message quotes it in our conversation, which the team can also open. Neither other members nor the assistant see them, and they serve no other purpose. These alerts are not a diagnosis. I can withdraw this consent at any time: my check-ins, these alerts and the automatic messages that mention them are then erased.

**Partnership request** (version 2026-12-27)

> I agree that RUNAX keeps this information to study my request and reply to it. Only the team reads it, it is not used for any advertising, and it is erased at the latest 12 months after it is received. I can ask for it to be deleted at any time.

This last text comes from `lib/domain/partenaires.ts`: the person who writes for a brand has no account, and the version they
read is kept with their request (T27).

**Request signalling interest in a camp** (version 2026-12-27)

> I agree that the RUNAX team sees my username, my account’s email address, the language of this page and the date of my request, and writes to me about this camp, without any advertising. I can withdraw my request at any time; it is erased at the latest 90 days after the camp ends.

> I have reached the age of majority where I live.

This text comes from `lib/domain/stages.ts`; the version read is kept with the request (T29).

### Versions replaced on December 27, 2026

The platform was called BENEX ATHLETIC until December 27, 2026. The request signalling interest in a camp is a new text.
The four others differ from the previous ones only by this name: `sante` and `avertissement-coaching`, version
2026-12-22; `recuperation` and the partnership request, version 2026-12-24.

- A consent given under the former name is not presumed given under the new one: it is asked for again. Until then, no
  new heart rate is kept, no new check-in is accepted, and the coach no longer reads any health data. What was kept
  stays, visible to the person alone, until they act: renew or withdraw.
- The original text of each account consent is kept word for word (`lib/domain/consentements-remplaces.ts`), and the
  account export gives the person the one they read.
