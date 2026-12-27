// Small talk with the people who run the club, once their three copies are compared. It follows their role in the admin
// panel, and says nothing about the person: those facts are in their profile.

/** What somebody is called: "Dr. Merin Thomas" is Dr. Merin, "N Priyanka" is Priyanka. */
export const callName = (name: string) => {
  const words = name.trim().split(/\s+/),
    title = words.length > 1 && /^(dr|prof|mr|mrs|ms)\.?$/i.test(words[0]) ? words.shift() : "",
    first = words.find((w) => w.replaceAll(".", "").length > 1) ?? words[0]; // not an initial
  return [title, first].filter(Boolean).join(" ");
};

/** Which of the known first names is in a full name. */
export const whose = (name: string, known: string[]) =>
  name
    .toLowerCase()
    .split(/[^a-z]+/)
    .find((w) => known.includes(w));

export const HELLO = {
  before: (n: string) => `Hi, I am ${n}. Thank you for comparing our copies.`,
  after: (n: string) => `Hi, I am ${n}. The city looks good again, thanks to you.`,
};
export const ASKS = ["How are you?", "What do you do here?", "Any advice for me?"] as const;
export const PROFILE = "See profile",
  BYE = "Goodbye";

type Answers = [how: string, work: string, tip: string]; // in the order of ASKS
// the first that fits the role; people with the same role take turns with its answers
const CHATS: [RegExp, Answers[]][] = [
  [
    /founder/i,
    [
      [
        "Proud, honestly. A club is doing well when it can repair itself.",
        "I founded DevSphere. Now I advise the team that runs it.",
        "Start before you feel ready. You can fix the rest in the open.",
      ],
    ],
  ],
  [
    /faculty/i,
    [
      [
        "Very well, thank you. It is good to see students solve this together.",
        "I am the faculty advisor. I guide the club and its team.",
        "Ask questions early. Nobody learns by staying quiet.",
      ],
    ],
  ],
  [
    /vice.?president/i,
    [
      [
        "Good, and busy. There is always one more thing to plan.",
        "I help lead the club, and step in wherever the team needs a hand.",
        "Say yes to one small task. The next one is easier.",
      ],
    ],
  ],
  [
    /president/i,
    [
      [
        "Much better, now that the crew is safe. How are you holding up?",
        "I lead the club and its core team. Mostly I make sure nobody works alone.",
        "Come to one event. You only need to be curious.",
      ],
    ],
  ],
  [
    /tech|develop|engineer/i,
    [
      [
        "Good. No red lines in the log for five whole minutes.",
        "I look after the technical work of the club, and its website.",
        "Read what a command does before you run it. This city learned that the hard way.",
      ],
    ],
  ],
  [
    /secretary/i,
    [
      [
        "Calm again. Everything is back where it belongs.",
        "I keep the club organised: what is planned, who does it, and when.",
        "Write things down. A good note is a small backup.",
      ],
    ],
  ],
  [
    /public|relations|outreach|social|marketing/i,
    [
      [
        "Great! I finally have good news to share.",
        "I do public relations. I tell people what the club is making.",
        "Show your work, even when it is not finished. That is how people find you.",
      ],
    ],
  ],
  [
    /design/i,
    [
      [
        "Happy. The colours are back, and I missed them.",
        "I lead the design work, so that things are clear and nice to use.",
        "Make it simple first. Then make it beautiful.",
      ],
    ],
  ],
  [
    /advis|mentor/i,
    [
      [
        "Good, thanks. I like it when a problem ends with everyone knowing more.",
        "I advise the core team. They decide, and I help them see the options.",
        "Find someone to work with. You will both go further.",
      ],
      [
        "Doing well. It is quiet here, the way a backup should be.",
        "I am an advisor. The team brings me the hard questions.",
        "Break something small, then repair it. It is the fastest way to learn.",
      ],
      [
        "All good. I had my copy with me the whole time.",
        "I advise the team, mostly by asking “why” once more.",
        "Finish one small thing before you start a big one.",
      ],
    ],
  ],
];
const ANYONE: Answers[] = [
  [
    "Good, thank you. It is nice that somebody asks.",
    "I am part of the team that runs the club.",
    "Come and say hello at an event. That is how most of us started.",
  ],
  [
    "Fine, now that the lights are back in the valley.",
    "I help the club with whatever comes up next.",
    "Pick something that interests you, and begin.",
  ],
];

/** The answers of everybody, in the order of the list. */
export const chatsOf = (roles: string[]): Answers[] => {
  const used = new Map<Answers[], number>();
  return roles.map((role) => {
    const set = CHATS.find(([fits]) => fits.test(role))?.[1] ?? ANYONE,
      n = used.get(set) ?? 0;
    used.set(set, n + 1);
    return set[n % set.length];
  });
};
