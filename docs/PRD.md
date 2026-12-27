# DevSphere Website: Product Requirements Document

| | |
|---|---|
| Product | DevSphere club website, version 2 |
| Author | Harshul Kala, Tech Lead, DevSphere |
| Organisation | DevSphere, RV University |
| Document version | 2.2, 27 December 2026 |
| Status | For review. Not yet approved by the core team |
| Preview | https://devsphere-web-web.kiseki-kiroku.workers.dev |
| Source code | https://github.com/l41n-pr0t0/DevSphere-web-web |

## 1. Summary and request

The core team is asked to approve version 2 of the DevSphere website as the replacement for the current site. It was built on the author's own initiative and can be tried in full at the preview address.

The website has one main job: a student who has never heard of DevSphere should understand within seconds what the club does, and know how to join. It does this on a single illustrated page, supported by five short Git puzzles, an events calendar and an admin panel that lets the club update its own content.

Of 58 requirements, 28 are built and covered by automated tests, 22 are built without a dedicated test, 6 are built but need further checks, and 2 wait on the club. Section 10 lists what must happen before launch. Section 11 lists the decisions needed.

## 2. Problem

DevSphere is RV University's open source and Web3 club. Four problems with its web presence led to this version:

- The current site does not quickly answer the question "what does this club do?"
- Student club sites tend to look alike, so little about them is remembered.
- Many students find Git and pull requests intimidating, and reading about them does not change that.
- Event and team changes have needed a developer, so content goes out of date.

## 3. Goals and scope

### 3.1 Goals and measures

| Goal | Measure | Target | Baseline |
|---|---|---|---|
| Make the club's purpose clear at once | Students who can say what DevSphere does after seeing the first screen for five seconds | 8 of 10 (proposed) | Not measured |
| Bring in more members | Join form responses in the month after launch | Higher than the month before | To be recorded before launch |
| Get students to try Git | Award claims received by email each month | To be set after the first month | None: new feature |
| Keep content current | Event and team changes made without a developer | All of them | None: new feature |

### 3.2 Out of scope

Version 2 does not include visitor accounts, event registration, payments, a leaderboard, or a separate page for each program.

## 4. Users

| User | Situation | Needs from the site |
|---|---|---|
| First-year student | Little or no coding experience; unsure whether they may join | To see that membership is free and starts from zero |
| Student who already codes | Looking for real projects, hackathons and mentors | To find open-source drives and the apprenticeship |
| Partner, speaker or faculty member | Wants to know who runs the club | The team, the partners and an email address |
| Core team member | Keeps events, team and notices up to date | To make changes without writing code |

## 5. Requirements

Priority shows what launch depends on. "Must" is needed for launch; "Should" is important but can follow.

Status shows how much evidence stands behind each requirement:

| Status | Meaning |
|---|---|
| Verified | Built, and the main behaviour is covered by an automated test |
| Built | Built, without a dedicated automated test |
| Partial | Built, but the check named beside it is still outstanding |
| Open | Waiting for a decision or content from the club |

### 5.1 First screen

| ID | Requirement | Priority | Status |
|---|---|---|---|
| H1 | State that DevSphere is RV University's open source and Web3 club, what it does, and that it is free | Must | Built |
| H2 | Show Join without scrolling | Must | Built |
| H3 | Give each action one home: the puzzles are reached from the menu and the arcade section, not from the first screen | Must | Built |
| H4 | Show loading progress while the scene is prepared, and never hold the visitor for more than nine seconds | Must | Built |
| H5 | Show the headline and all other words directly in the scene, without boxes; the scene fades behind them so they stay readable | Must | Verified |

### 5.2 Story and scene

| ID | Requirement | Priority | Status |
|---|---|---|---|
| S1 | Tell the story in pictures, without story captions | Must | Built |
| S2 | Draw the power line as a Git branch whose commits light up as the raven passes | Must | Built |
| S3 | Keep each place dark until the raven lands there, then switch on its lights | Must | Verified |
| S4 | Add one bird to the flock at each stop | Should | Built |
| S5 | Give the valley real depth: ground in perspective, with trees, houses and roads at many distances | Must | Built |
| S6 | Light the tower when the raven reaches the final section | Must | Verified |
| S7 | Fill the background with moving life: students, animals, windmills, boats and a train | Must | Built |
| S8 | Place some words inside the scene: painted signs, and lines from the raven and owl | Should | Built |
| S9 | Open story mode, a game with its own film, after five small quests on the main page | Should | Built |
| S10 | Keep the scene smooth on slow devices by drawing an easier picture when frames are late | Must | Verified in Chrome with a slowed processor and no graphics chip; real devices pending |

### 5.3 Day and night

| ID | Requirement | Priority | Status |
|---|---|---|---|
| D1 | Match the sky, sun and light to the visitor's local time | Must | Verified |
| D2 | Switch page colours between day and night so text stays readable | Must | Built |
| D3 | Show the moon in its real phase | Should | Built |
| D4 | Give the visitor a clock that moves the valley to any hour and back to their own time | Must | Verified |
| D5 | Let a link open at a chosen hour, for example `?hour=21` | Should | Built |

Sunrise and sunset are fixed at about 5:54 am and 6:36 pm, which suits Bengaluru. They do not change with the season.

### 5.4 Git puzzles and awards

| ID | Requirement | Priority | Status |
|---|---|---|---|
| P1 | Offer five short puzzles: ship a change, use a branch, merge, undo a shared commit, settle a conflict | Must | Verified |
| P2 | Run commands on a working model of a repository and draw the commit graph after each one | Must | Verified |
| P3 | Explain in plain words why a command was refused | Must | Verified |
| P4 | Remember progress on the visitor's own device | Should | Verified |
| P5 | Give an award card with the visitor's GitHub username after all five | Must | Verified |
| P6 | Let the visitor claim an award by emailing the card to the club, with or without a mail app | Must | Verified |
| P7 | Publish what the awards are and how often they are given | Must | Open: club to decide |
| P8 | Open the arcade only when the visitor asks for it | Must | Verified |

The puzzles run in the visitor's browser and no results are stored on a server. Solving all five creates an award card on the visitor's device, and a button opens an email to the club in Gmail with their GitHub profile filled in. The club inbox is the only record of claims.

A visitor with technical skill could produce a card without solving the puzzles. Before giving a prize, a core member should ask the claimant to solve one puzzle in person. The scheme suits small awards and should not be used for prizes of real value.

### 5.5 Team

| ID | Requirement | Priority | Status |
|---|---|---|---|
| T1 | Give every member their own pixel portrait, based on their photo | Must | Verified |
| T2 | Use one portrait size, face position and background | Must | Built |
| T3 | Do not show or publish the original photos on the website | Must | Verified |
| T4 | Show the role under the name at all times | Must | Built |
| T5 | Open a profile with a short description when any part of the card is pressed | Must | Verified |
| T6 | Use matching GitHub and LinkedIn icons in one position | Must | Built |
| T7 | Replace the draft descriptions with each member's own words | Should | Open: waiting for members |

### 5.6 Questions and joining

| ID | Requirement | Priority | Status |
|---|---|---|---|
| F1 | Answer what the club is, who can join, what it runs, what it costs and how to join | Must | Built |
| F2 | Open answers smoothly, one at a time, with a reaction from the owl | Should | Verified |
| F3 | End the questions section with the join link and the club email address | Must | Built |
| F4 | Warn students about anyone who asks for money in the club's name | Must | Built |

### 5.7 Notices, events and admin panel

| ID | Requirement | Priority | Status |
|---|---|---|---|
| N1 | Show one current notice, such as an event, on the first screen | Must | Verified |
| N2 | Let the club change the notice from the admin panel | Must | Built |
| N3 | Start and end a notice by date without anyone removing it | Should | Built |
| N4 | Show planned events and festivals in a month calendar | Must | Verified |
| N5 | Let the club add, change and remove events from the admin panel | Must | Verified |
| N6 | Let the club add, remove, reorder and edit core team and founders, with photo, GitHub, LinkedIn, Instagram and X | Must | Verified |
| N7 | Keep the admin panel closed to the public: password held on the server, limited tries, sign-in that expires | Must | Verified |
| N8 | Turn an uploaded photo into a pixel portrait in the browser, without uploading the original | Must | Verified |
| N9 | Bring back any of the last ten saves from the admin panel | Should | Verified |

### 5.8 Quality

| ID | Requirement | Priority | Status |
|---|---|---|---|
| Q1 | Keep the page complete and usable if motion is turned off or the scene cannot run | Must | Verified |
| Q2 | Make every control reachable by keyboard | Must | Partial: full keyboard check pending |
| Q3 | Scroll smoothly on an ordinary student laptop | Must | Partial: real laptops pending |
| Q4 | Fit every common phone and tablet, upright and sideways | Must | Partial: 136 simulated sizes pass; real devices pending |
| Q5 | Work in Chrome, Edge, Firefox and Safari | Must | Partial: Chrome only so far |
| Q6 | Stay readable when a dark-mode browser extension is on | Should | Partial: check with an extension pending |
| Q7 | Give search engines a title, description and address for each page, a sitemap, and facts about the club, its questions and events | Should | Verified |

### 5.9 Seasons, festivals and sound

| ID | Requirement | Priority | Status |
|---|---|---|---|
| A1 | Show winter, spring, summer or autumn by date | Must | Verified |
| A2 | Dress the site for New Year, Holi, Eid al-Fitr, Halloween, Diwali and Christmas | Must | Partial: Eid dates are estimates |
| A3 | Offer ambient sound that follows the hour, season and place, muted at the start of every visit until the visitor turns it on | Must | Verified |
| A4 | Open each visit with a welcome screen that clears when the visitor scrolls or presses Enter | Must | Verified |
| A5 | Let visitors choose the time, season and festival on the welcome screen | Must | Verified |
| A6 | Give each festival its own trees, decorations and falling petals, powder, leaves or snow | Must | Built |

## 6. Page structure

The page is a valley crossed by a power line drawn as a Git branch. As the visitor scrolls, a raven carries a lantern along the line. Each place it reaches lights up and another bird joins the flock, so the page shows what the club offers: a student arrives alone, learns by contributing, and leaves as part of a group.

| Section | Scene | Purpose |
|---|---|---|
| Welcome | A workshop wall with an LED sign and a window onto the valley, burned away by scrolling | Set the mood |
| First screen | The raven alone with its lantern, and the notice balloon | What the club is |
| Workshops | A workshop powers on | Learn |
| Hackathons | A barn with tents and laptops | Build |
| Open-source drives | A building whose windows form a contribution graph | Contribute |
| Tech talks | An owl beside a lit screen | Hear from people in the field |
| Apprenticeship | A library inside an old tree | Work with a mentor |
| Events | A calendar board | See what is planned |
| Git puzzles | An arcade building the visitor can enter, where the raven plays the machines | Try it |
| Team | A lit village | Who runs the club |
| Members | Ravens on the wire with notes | What members say |
| Partners | Pylons that hold up the line | Who supports the club |
| Questions | An owl on a pile of books | Remove doubts |
| Join | The tower lights up | Take the first step |

## 7. Technical approach

| Area | Approach |
|---|---|
| Hosting | Astro on Vercel, where the current club website runs, with a preview on Cloudflare built from the same code. Every push is built and published automatically |
| Content | Events, team, notices and festival dates are held in an Upstash Redis database connected to Vercel (on the preview, in Cloudflare storage) and edited in the admin panel. Other text is kept in content files |
| Scene | Drawn by code with WebGL 2, so there are no large scenery images to download. A plain page is shown if the scene cannot run |
| Portraits | Photos are converted to 72-pixel portraits on the editor's own computer. The original is not uploaded |
| Speed | Vercel keeps a copy of the home page for about a minute. Saving in the admin panel is designed to clear that copy at once |
| Testing | Puzzle rules are tested before each build, and a failure stops publication. Browser tests run on GitHub after each push; they report faults but do not stop publication |
| Licence | Code under the GNU GPL, version 3 or later. Member photos and portraits, the club name and all logos are excluded |

## 8. Privacy and security

Visitors have no accounts, and the site uses no analytics or tracking cookies. Puzzle progress stays in the visitor's browser. So does the GitHub username typed for an award card, unless the visitor chooses to email it. The join form is a Google Form and follows Google's terms.

Names, portraits, descriptions and links of team members are published on the site, so each member's agreement is needed before launch.

The admin panel is protected by a password held on the server. Five wrong attempts lock that visitor out for 15 minutes, and a sign-in expires after 12 hours. The last ten saved versions can be restored.

## 9. Risks

| Risk | Effect | Response |
|---|---|---|
| Hosting and source code sit in one member's personal accounts | The club could lose control of the site when that member leaves | Move both to accounts owned by the club, or name a second administrator |
| The scene runs slowly on older laptops or phones | Visitors leave before reaching the join link | Test on real devices before launch; keep the plain page as a fallback |
| The site behaves differently in Safari or Firefox | Some visitors, including iPhone users, see faults | Test in both before launch |
| A member does not want their portrait online | Complaint, or loss of trust | Get agreement first; a person can be removed in the admin panel |
| Award cards are copied or faked | Awards go to the wrong people | Ask the claimant to solve one puzzle in person |
| Nobody keeps events up to date | The site becomes stale | Name a content owner before launch |

## 10. Launch plan

| Stage | Work | State |
|---|---|---|
| 1 | Design, story, puzzles, admin panel, phone and tablet layouts | Complete |
| 2 | Core team review of this document and the preview | Next |
| 3 | Member approval of portraits and descriptions; award details | Waiting on stage 2 |
| 4 | Testing on real devices, in Safari, Firefox and Edge, and by keyboard | Waiting on stage 2 |
| 5 | Launch at the club's chosen address | Waiting on stages 3 and 4 |

The site is ready to launch when:

1. The core team has approved this document.
2. Every "Must" requirement is Verified or Built, with none Partial or Open.
3. Every listed member has approved their portrait and description.
4. The number of join form responses in the previous month has been recorded.

## 11. Decisions needed

| No. | Decision | Needed for |
|---|---|---|
| 1 | Will version 2 replace the current site? | Stage 2 |
| 2 | Which web address will it use, and which club accounts will own the hosting and code? | Launch |
| 3 | What are the puzzle awards, and how often are they given? | P7 |
| 4 | Who checks the club inbox for award claims? | P7 |
| 5 | Who holds the admin password and keeps events up to date? | Launch |
| 6 | What is the launch date? | Stage 5 |

## 12. Revision history

| Version | Date | Change |
|---|---|---|
| 1.2 | 26 December 2026 | Requirements for the built version |
| 1.3 | 26 December 2026 | Restoring earlier saves; browser tests on GitHub |
| 2.0 | 26 December 2026 | Restructured for core team review: evidence for each requirement, launch criteria, ownership risk, decisions |
| 2.1 | 27 December 2026 | Changes after the first core team feedback: club logo, team list, wooden boards, new phone layout, award email. Search engine support and hosting on Vercel |
| 2.2 | 27 December 2026 | Preview on Cloudflare; story mode saves only when asked and is played sideways on phones |
| 2.2 | 27 December 2026 | Words stand in the scene without boxes. Story mode at `/city` with a film. Easier picture for slow devices |
