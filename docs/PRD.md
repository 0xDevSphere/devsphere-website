# Product Requirements Document: DevSphere Website

| | |
|---|---|
| Product | DevSphere club website, version 2 |
| Owner | Harshul Kala, Tech Lead, DevSphere |
| Organisation | DevSphere, RV University |
| Document version | 1.3, 26 December 2026 |
| Status | Built for desktop, tablet and phone, and running on Cloudflare at devsphere-web-web.kiseki-kiroku.workers.dev. Testing on real devices and the official launch are pending. |

## 1. Summary

DevSphere is RV University's open source and Web3 club. The website has one main job: a student who has never heard of the club should understand what it does within seconds, and know how to join.

The site is a single page set in an illustrated valley. A power line runs through it, drawn as a Git branch. As the visitor scrolls, a raven carries a soul lantern along the line, each place it reaches lights up, and another bird joins it. The visitor sees what the club offers: you arrive alone, you learn by contributing, and you leave as part of a group.

## 2. Problem

- The previous site was dark and gave no quick answer to "what does this club do?"
- Club sites tend to look alike, so nothing stays in a student's memory.
- Many students find Git and pull requests intimidating, and a page of text does not change that.
- Events and team changes needed a developer, so the site went out of date.

## 3. Goals

| Goal | How we will know |
|---|---|
| The purpose is clear at once | In a five-second test, 8 of 10 students can say what DevSphere does |
| More students join | Join form responses in the month after launch, compared with the month before |
| Visitors try Git, not only read about it | Award claims received by email each month |
| The club keeps it current | Events and team changes are made in the admin panel, without code |

The first figure is a proposed target. The current number of joiners per month has to be recorded before launch so the second can be compared.

### Not in this version

- Visitor accounts or logins (only the club's admin panel has a sign-in)
- Event registration or payments
- An automatic leaderboard
- Separate pages for each program

## 4. Users

**A curious first-year student.** Has little or no coding experience and is unsure if they are allowed to join. Needs to see that it is free and starts from zero.

**A student who already codes.** Wants real projects, hackathons and mentors. Needs to find open-source drives and the apprenticeship.

**A partner, speaker or faculty member.** Wants to know who runs the club and how to reach them. Needs the team, the partners and an email address.

## 5. Requirements

Priority: **Must** is needed for launch. **Should** is important but could follow.

### 5.1 First screen

| ID | Requirement | Priority | Status |
|---|---|---|---|
| H1 | State that DevSphere is RV University's open source and Web3 club, what it does, and that it is free | Must | Done |
| H2 | Show Join without scrolling | Must | Done |
| H3 | Say each thing once: the menu and the arcade section lead to the puzzles, not the first screen | Must | Done |
| H5 | Show the headline on a notice board standing in the valley, which burns away when the visitor scrolls on | Must | Done |
| H4 | Show real loading progress while the scene is prepared, and never hold the visitor longer than nine seconds | Must | Done |

### 5.2 Story and scene

| ID | Requirement | Priority | Status |
|---|---|---|---|
| S1 | Tell the story in pictures, without story captions | Must | Done |
| S2 | Draw the power line as a Git branch whose commits light up as the raven passes | Must | Done |
| S3 | Keep each place dark until the raven lands there, then switch on its lights | Must | Done |
| S4 | Add one bird to the flock at each stop | Should | Done |
| S5 | Give the valley real depth: ground in perspective, with trees, houses and roads at many distances | Must | Done |
| S6 | Light the tower when the raven reaches the final section | Must | Done |
| S7 | Fill the background with life: students, animals, windmills, boats, a train, smoke and wind | Must | Done |
| S8 | Place some words inside the scene: a headline board, painted signs, and lines from the raven and owl | Should | Done |

### 5.3 Day and night

| ID | Requirement | Priority | Status |
|---|---|---|---|
| D1 | Match the sky, sun and light to the visitor's local time | Must | Done |
| D2 | Switch page colours between day and night so text stays readable | Must | Done |
| D3 | Show the moon in its real phase | Should | Done |
| D4 | Give the visitor a clock that moves the valley to any hour and back to their own time | Must | Done |
| D5 | Let a link open at a chosen hour, for example `?hour=21` | Should | Done |

Sunrise and sunset are fixed at about 5:54 am and 6:36 pm, which suits Bengaluru. They do not change with the season.

### 5.4 Git puzzles and awards

| ID | Requirement | Priority | Status |
|---|---|---|---|
| P1 | Offer five short puzzles: ship a change, use a branch, merge, undo a shared commit, settle a conflict | Must | Done |
| P2 | Run commands on a working model of a repository and draw the commit graph after each one | Must | Done |
| P3 | Explain in plain words why a command was refused | Must | Done |
| P4 | Remember progress on the visitor's own device | Should | Done |
| P5 | Give an award card with the visitor's GitHub username after all five | Must | Done |
| P6 | Let the visitor claim an award by emailing the card to the club | Must | Done |
| P8 | Open the arcade only when the visitor asks for it | Must | Done |
| P7 | Publish what the awards are and how often they are given | Must | Club to decide |

**How awards work without a database.** The puzzles run in the visitor's browser. Solving all five creates a picture of the award card on their device, and a button opens an email to the club with their GitHub profile filled in. The club inbox is the only record.

**Known limit.** Someone with technical skill could create a card without solving the puzzles. Before giving a prize, a core member should ask the claimant to solve one puzzle in person. This is enough for small awards. It is not suitable for prizes of real value.

### 5.5 Team

| ID | Requirement | Priority | Status |
|---|---|---|---|
| T1 | Give every member their own pixel portrait, based on their photo | Must | Done |
| T2 | Use one portrait size, face position and background | Must | Done |
| T3 | Do not show or publish the original photos on the website | Must | Done |
| T4 | Show the role under the name at all times | Must | Done |
| T5 | Open a profile with a short description when any part of the card is pressed | Must | Done |
| T6 | Use matching GitHub and LinkedIn icons in one position | Must | Done |
| T7 | Replace the draft descriptions with each member's own words | Should | Waiting for members |

### 5.6 Questions and joining

| ID | Requirement | Priority | Status |
|---|---|---|---|
| F1 | Answer what the club is, who can join, what it runs, what it costs and how to join | Must | Done |
| F2 | Open answers smoothly, one at a time, with a reaction from the owl | Should | Done |
| F3 | Close with "Still curious? The raven is waiting.", the join link and the club email | Must | Done |
| F4 | Warn students about anyone who asks for money in the club's name | Must | Done |

### 5.7 Notices, events and admin panel

| ID | Requirement | Priority | Status |
|---|---|---|---|
| N1 | Show one current notice, such as an event, on a cloth under a hot air balloon on the first screen | Must | Done |
| N2 | Let the club change the notice from the admin panel | Must | Done |
| N3 | Start and end a notice by date without anyone removing it | Should | Done |
| N4 | Show planned events and festivals in a month calendar | Must | Done |
| N5 | Let the club add, change and remove events from the admin panel | Must | Done |
| N6 | Let the club add, remove, reorder and edit core team and founders, with photo, GitHub, LinkedIn, Instagram and X | Must | Done |
| N8 | Turn an uploaded photo into a pixel portrait in the browser, without uploading the original | Must | Done |
| N7 | Keep the admin panel closed to the public: password held on the server, limited tries, sign-in that expires | Must | Done. The club must set the live password |
| N9 | Bring back any of the last ten saves from the admin panel | Should | Done |

### 5.8 Quality

| ID | Requirement | Priority | Status |
|---|---|---|---|
| Q1 | Keep the page complete and usable if motion is turned off or the scene cannot run | Must | Done |
| Q2 | Make every control reachable by keyboard | Must | Built, needs a full check |
| Q3 | Scroll smoothly on an ordinary student laptop | Must | Needs testing on real devices |
| Q4 | Fit every common phone and tablet, upright and sideways | Must | Done in simulation at 136 screen sizes. Needs real phones |
| Q5 | Work in Chrome, Edge, Firefox and Safari | Must | Tested in Chrome only |
| Q6 | Stay readable when a dark-mode browser extension is on | Should | Built, needs a check with the extension |

### 5.9 Seasons, festivals and sound

| ID | Requirement | Priority | Status |
|---|---|---|---|
| A1 | Show winter, spring, summer or autumn by date | Must | Done |
| A2 | Dress the site for New Year, Holi, Eid al-Fitr, Halloween, Diwali and Christmas | Must | Done. Eid dates are estimates |
| A3 | Play ambient sound that changes with the hour, season and place. Muted until the visitor turns it on | Must | Done |
| A4 | Open each visit with a welcome screen that burns away from the pointer on scroll | Must | Done |
| A5 | Let visitors choose the time, season and festival on the welcome screen | Must | Done |
| A6 | Give each festival its own trees and falling petals, powder, leaves or snow, and Halloween its own dark raven | Must | Done |

## 6. What the visitor sees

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

- **Website:** Astro on Cloudflare. A small server part serves the home page and the admin panel, and stores events, team and notices in Cloudflare storage.
- **Scene:** WebGL 2. All scenery is drawn by code, so there are no large images to download.
- **Portraits:** a script, or the admin panel in the browser, turns each photo into a 72-pixel portrait. Photos are not sent to any service.
- **Content:** programs, questions, team, partners and quotes live in simple data files that can be edited without touching the design.
- **Checks:** automated tests cover the puzzles, the time of day, the team cards, the questions, the story from start to finish, and the version without motion. The browser tests also run on GitHub after every push.

## 8. Privacy

Visitors have no accounts, and there are no analytics or tracking cookies. The admin panel uses one sign-in cookie. Names, portraits and links of team members are stored so they can be shown. Puzzle progress stays in the visitor's browser. A GitHub username typed for the award card stays there too, unless the visitor chooses to email it. The join form is a Google Form and follows Google's terms.

## 9. Risks

| Risk | Response |
|---|---|
| The scene is slow on older laptops | Test on real devices before launch. The plain version already exists as a fallback |
| Award cards are faked | Ask the claimant to solve one puzzle in person |
| A member does not want their portrait online | Get each member's agreement before launch. Removing a person is a one-line change |
| Content goes out of date after the team changes | Content is kept apart from design, with a written editing guide |

## 10. Plan

| Stage | Work | State |
|---|---|---|
| 1 | Desktop design, story, puzzles, day and night | Done, in review |
| 2 | Member descriptions, award details, portrait approval | Next |
| 3 | Phone and tablet layout | Done, in review |
| 4 | Testing on real devices, browsers and with a keyboard | Next |
| 5 | Launch | After club approval |

## 11. Decisions needed from the club

1. What are the awards, and how often are they given?
2. Who checks the club inbox for claims?
3. Does every member approve their portrait and description?
4. What is the launch date?
5. Who holds the admin password and keeps events up to date?
