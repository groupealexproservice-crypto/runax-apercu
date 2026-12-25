# Rules for minors — draft

> **Draft for review by a lawyer. Do not publish as is.**
> Working version of December 24, 2026, written from what the code does. Passages marked `[TO BE COMPLETED: …]` or
> `[TO BE DECIDED: …]` are for BENEX ATHLETIC to settle; "Note for the lawyer" flags a point to check. French version:
> `regles-mineurs.fr.md`, which prevails.

## 1. Principle

BENEX ATHLETIC is not intended for children. To create an account, you must have reached the minimum age set for your country
or region of residence, between 13 and 16. **No parental consent is provided for**: a person under that age cannot
create an account, even with a parent's agreement.

Without an account, the site can be read by anyone: courses, tools and public pages ask for no data. No member
activity, profile or comment is visible without signing in.

## 2. Minimum age by country or region

| Code  | Country or region                    | Minimum age |
| ----- | ------------------------------------ | ----------- |
| CA-QC | Canada — Quebec                      | 14          |
| CA    | Canada — other province or territory | 13          |
| DE    | Germany                              | 16          |
| AT    | Austria                              | 14          |
| BE    | Belgium                              | 13          |
| BG    | Bulgaria                             | 14          |
| CY    | Cyprus                               | 14          |
| HR    | Croatia                              | 16          |
| DK    | Denmark                              | 13          |
| ES    | Spain                                | 14          |
| EE    | Estonia                              | 13          |
| US    | United States                        | 13          |
| FI    | Finland                              | 13          |
| FR    | France                               | 15          |
| GR    | Greece                               | 15          |
| HU    | Hungary                              | 16          |
| IE    | Ireland                              | 16          |
| IS    | Iceland                              | 13          |
| IT    | Italy                                | 14          |
| LV    | Latvia                               | 13          |
| LI    | Liechtenstein                        | 16          |
| LT    | Lithuania                            | 14          |
| LU    | Luxembourg                           | 16          |
| MT    | Malta                                | 13          |
| NO    | Norway                               | 13          |
| NL    | Netherlands                          | 16          |
| PL    | Poland                               | 16          |
| PT    | Portugal                             | 13          |
| RO    | Romania                              | 16          |
| GB    | United Kingdom                       | 13          |
| SK    | Slovakia                             | 16          |
| SI    | Slovenia                             | 15          |
| SE    | Sweden                               | 13          |
| CH    | Switzerland                          | 16          |
| CZ    | Czechia                              | 15          |
| AUTRE | Other country                        | 16          |

This table is the one in the code (`lib/domain/age.ts`). It follows the age of digital consent under Article 8 of the
GDPR in each country of the European Union, the European Economic Area, Switzerland and the United Kingdom; 14 in
Quebec (section 4.1 of the Act respecting the protection of personal information in the private sector); 13 elsewhere
in Canada and in the United States (COPPA). For a country not on the list, the most protective age applies: 16.

Ages can be set without changing the code, per country (`RUNAX_AGE_MINIMUM_PAR_PAYS`, for example "FR=15,US=16") and
for other countries (`RUNAX_AGE_MINIMUM_AUTRES`). The server refuses to start if a value is outside the 13 to 16 range
or names an unknown country.

> **Note for the lawyer**: confirm each age and the list of countries offered. In Canada outside Quebec, no statute
> sets an age: 13 follows the position of the Office of the Privacy Commissioner on children's consent; to be
> confirmed.

## 3. Age check

- At sign-up, the person chooses their country or region of residence and enters their date of birth. The server
  computes the age in completed years and compares it with the country's minimum.
- The form does not say in advance which age is required. After a refusal, the date entered is not sent back into the
  form, and the message states the required age: "BENEX ATHLETIC is open from 14 for Canada — Quebec. You cannot create an
  account yet."
- **The date of birth is never kept.** The account only keeps the country and the minimum age applied.
- No identity document is requested. It is a declaration: nothing technically prevents a new attempt with another
  date.

> **Note for the lawyer**: say whether this declaration is enough given the risk (no sensitive data is required,
> everything is private by default) or whether another brake is needed, for example blocking sign-up for 24 hours in
> the browser after a refusal.

## 4. Protections that apply to everyone

BENEX ATHLETIC does not keep the date of birth: it therefore does not know which members are minors. The default settings are
the most protective for everyone:

- profile and activities private by default; sharing requires an express action and a confirmed address;
- no activity, no profile and no comment is visible without signing in, and pages where members show themselves are not
  offered to search engines;
- of a public club, a person without an account reads the name, the description, the title and day of the upcoming runs, and
  the number of members from 5: never a username, a place or a time;
- no position is shared, live or afterwards: live tracking and watch files are read in the browser, and only a drawing
  of the route, with no latitude or longitude and without the first and last 200 metres, may be kept;
- no private messaging between community members: exchanges are limited to comments on shared activities and to a club's
  posts, which all its members read and can report. A coaching
  thread exists only between an athlete and their assigned coach; the authorized team can read it. The thread takes
  neither photos nor videos;
- any member can be blocked; every activity, comment, profile, club, club post, challenge and event can be reported; moderation is
  done by people;
- a group challenge never shows who takes part, ranks no one and asks no one for a distance: the page only gives a sum, from
  5 participants;
- a brand that supports a challenge only reads totals, from 5 people; no contest with prizes opens without a written
  validation of the territories and of the age.
  `[TO BE DECIDED: can a minor read a code, or take part in a draw?]`;
- no targeted advertising, no audience measurement, no advertising profiling, no automatic recommendation. Load and recovery
  alerts are calculated automatically: they are guides, with no automated decision;
- heart rate and recovery check-ins are only kept with an express consent for each; heart rate and the details of the
  check-ins are only visible to the person;
- after the athlete agrees, a coach sees the username, the programmes, the activities (even private ones, except those
  from Strava), the route drawing if one was kept, the saved plans, the training alerts and that coaching thread; the
  average sleep duration and the health alerts, only with the “recovery” consent. The coach does not see heart rate,
  position, notes or the runner profile.

## 5. Still to be decided

- `[TO BE DECIDED: should sign-up ask "Are you 18 or older?" and keep only that answer, to apply rules specific to
minors?]` Without this information, a rule reserved for minors cannot be applied.
- **Coaching**: `[TO BE DECIDED: may a minor be followed by a coach? Is a parent's agreement required?]` Today,
  nothing distinguishes them from an adult.
- **Paid offers**: before payments open, decide whether a minor may subscribe or buy an offer, and on what terms.
- **Group runs** (for example the free run in Montreal, still "to be confirmed"): `[TO BE DECIDED: minimum age,
presence or agreement of a parent, waiver.]`
- **Events and clubs created by members**: `[TO BE DECIDED: may a minor propose an event or a club run, sign up for one, or
join a club? With a parent's agreement?]` Today, any member with a confirmed address can propose an event, create a club or
  join an open club, and read its meeting places; any member can sign up for an event. Adults and minors who do not know each
  other may therefore meet in the same place.
- **Accounts created before December 13, 2026**: they declared they were 14 by ticking a box, without a country. No
  real account exists: to be decided only if accounts are migrated.

> **Note for the lawyer**: check, for the countries targeted, the rules specific to services used by minors (for
> example the United Kingdom's Age Appropriate Design Code, or Article 28 of the EU Digital Services Act and its
> exemption for small enterprises).

## 6. If a child has created an account

If BENEX ATHLETIC learns that an account belongs to a person under the minimum age (report from a parent or a member, or
finding by the team), the account is deleted and the person or their parent is informed.

The team deletes the account from the « Comptes » administration page (`app/administration/comptes/page.tsx`). It
looks the account up by its exact username or email address and types the username again to confirm. The data deleted
is the same as when the person deletes their own account. The deletion is recorded in the team's decision log,
without username or address; the reason is kept in the register of requests, held outside the platform. The platform
sends no notice, since the address disappears with the account: the team answers the person or their parent itself.
Steps to follow: section 9 of `docs/procedures/demandes-droits.md`.

A parent can write to the person in charge of the protection of personal information: `[TO BE COMPLETED: address]`.

## Sources in the code

- ages, bounds and settings: `lib/domain/age.ts`;
- sign-up validation and refusal message: `lib/domain/comptes.ts`;
- visibility: `lib/domain/communaute.ts`;
- GPS positions: `lib/domain/confidentialite-gps.ts`;
- coaching: `lib/serveur/coaching.ts`;
- point by point: `docs/conformite.md`, section "Âge minimal, données de santé et accords".
