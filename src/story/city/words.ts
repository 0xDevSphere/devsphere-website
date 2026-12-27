// Everything the game says. Short and plain; who speaks, and what.
// The world is one machine. The city is the copy that runs, the valley is its backup. A program nobody had signed
// was given full access, and it writes over the memory. Five blocks of it are left.
export type Line = [who: string, text: string];
const R = "Raven";

export const AFTER: Line[] = [
  [
    R,
    "The city is the copy that runs, and it is broken. The valley is its backup. When I am stuck here, I turn the world over.",
  ],
];
/** The one thing to do now. `turn` is said when it has to be done on the other side. */
export const GOAL = {
  workshops: {
    go: "Take the memory block",
    past: "Walk left, past the hole",
    turn: [
      "The street is gone. Turn the world and walk round the hole",
      "You are past the hole. Turn back to the city",
    ],
  },
  choice: {
    go: "Free the fox",
    wolf: "Free the wolf",
    turn: ["The wolf is in the valley", "The fox is in the city"],
  },
  archive: {
    go: "Take half of the key",
    turn: ["The other half is in the valley", "The other half is in the city"],
  },
  oak: {
    go: "Touch the signs: hash, sign, send, verify",
    read: "Read the signs at the oak",
    turn: ["These signs are broken. Read them in the valley", "Hash, sign, send, verify. Now do it in the city"],
  },
  arcade: {
    go: "Repair the circuit in the arcade",
    light: "Light the old lamp",
    turn: ["No power. The lamp for it is in the valley", "The power is back. Go back to the city"],
  },
  crew: { go: "Compare the crew’s copies", turn: ["The crew live in the valley", ""] },
  pier: { go: "Somebody is out on the pier", turn: ["", "The pier is in the city"] },
};
/** When the goal lies in another street. */
export const WAY = (street: string) => `Take the alley to ${street}`;
export const DARK: Line = [R, "No power. Its old lamp stands on the other side."];
/** Said the first time she comes near a broken place. */
export const INTRO: Record<string, Line> = {
  workshops: [
    R,
    "Here the street is wiped out, and the first memory block lies behind the hole. In the valley this street is still whole.",
  ],
  fox: [R, "A fox, and the letters are eating it. My light can stop that."],
  wolf: [R, "Here is the wolf. The letters followed it all the way into the backup."],
  archive: [
    R,
    "The archive is locked. Its key was cut in two, so that nobody could open it alone. One half is here, the other in the valley.",
  ],
  oak: ["Owl", "A program from nowhere, and nobody checked who had signed it. Do you still know how it is done?"],
  arcade: [R, "The arcade is dark. Both worlds hang on one wire. Light one, and the other wakes up."],
  crew: [R, "Everyone in the crew keeps a full copy. One copy can be wrong, so I will compare three."],
};
/** The three copies, told by the raven; the marks can be seen over their heads. */
export const COPIES: ((name: string) => Line)[] = [
  (n) => [R, `${n} kept a copy. Five marks. I will remember them.`],
  (n) => [R, `${n} has one too, but the third mark is different.`],
  (n) => [R, `And the copy of ${n} is the same as the first.`],
];
export const TRUST: Line = [R, "Three copies, and one was changed. Which marks are right?"];
export const TRUSTS = ["The ones that two copies share", "The ones that only one copy has"] as const;
export const ALONE: Line = ["Owl", "One voice against two? Look at the marks again."];
/** Said by the raven when one of them is free; `both`: it was the second. */
export const SAVED: Record<"fox" | "wolf", (both: boolean) => Line[]> = {
  fox: (both) => [
    [R, "There. Come on, little fox. You know these streets. Show me the way."],
    ...(both ? [] : [[R, "You were two when you ran. The wolf must be on the other side."] as Line]),
  ],
  wolf: (both) => [
    [R, "Easy, wolf. You are free. In the valley, you lead."],
    ...(both ? [] : [[R, "You were two when you ran. The fox must be in the city."] as Line]),
  ],
};
/** What each saved block tells about that morning, in the order they are found. */
export const CLUES: Line[][] = [
  [[R, "One block is back, and there is a log in it. The program was started from inside the city."]],
  [[R, "Two. The log says it was the first thing this person ever ran here."]],
  [[R, "Three. The city warned them, and they typed “sudo” because an old guide told them to. That is no attack."]],
  [[R, "Four. One machine never switched off. It is down at the pier."]],
  [
    [R, "All five, and the checksum is right. Nothing is missing."],
    [R, "And the pier is back. Somebody is still out there."],
  ],
];
export const WRONG: Line = ["Owl", "Not yet. Something has to come before that."];

export const MEET: Line[] = [
  ["Student", "Please stay away. I broke everything."],
  [
    "Student",
    "It was my first day. The program would not start, so I gave it full access. Then all the lights went out.",
  ],
];
export const ASK = [
  ["You should have known better.", "harsh"],
  ["Show me what you typed.", "kind"],
] as const;
export const HARSH: Line[] = [
  ["Student", "I know. That is why I am sitting out here."],
  [R, "(That did not help. I was new once, too.)"],
];
export const KIND: Line[] = [
  ["Student", "You are not angry?"],
  [R, "Everybody breaks something. I once deleted the moon."],
  [R, "It is only lost if nobody kept a copy. I have the five blocks. You start the city."],
  ["Student", "First I check who signed it. Then I start it."],
];
export const END: Line[] = [
  ["Student", "It is running! They are all still here!"],
  [R, "And there is a new name in the log, next to the word “started”. It is yours."],
];

/** Asked at the pier when she comes back after the end. */
export const AGAIN: Line = [R, "The city is whole, and your card was made here. Want to play it again?"];
export const AGAINS = ["Play again", "Change my card", "Look around"] as const;

export const STREETS = ["Main Street", "Thread Street", "Cache Quay"];
/** People in the street once the city is whole again. */
export const TALK: Line[] = [
  ["Baker", "I stopped in the middle of a sentence, and went on an hour later. What a strange pause."],
  ["Student", "My window was grey for an hour. I wrote my first program under that window."],
  ["Tram driver", "The tram runs on a loop. I used to think that was a joke."],
  ["Neighbour", "They say you were a raven once. They say you still are."],
  ["Student", "I signed up for the hackathon and forgot what I wanted to build. Now I remember."],
  ["Painter", "I paint the shop signs. Something wrote zeros over them, and my name went too."],
  ["Night guard", "I saw someone run to the pier before the lights went out. They were crying."],
  ["Student", "Nobody here started as an expert. The baker still switches it off and on again."],
  ["Neighbour", "This tree was here at the first boot. It keeps the oldest books."],
];
export const AFTERWARDS: Line[] = [
  ["Baker", "All lights on, all bread in. Thank you."],
  ["Student", "The new one from the pier is in my workshop. They ask the best questions."],
  ["Tram driver", "On time for the first time since the crash."],
  ["Neighbour", "There is a new window lit in the archive. Is it yours?"],
  ["Student", "I read the warnings now. All of them. They are quite well written."],
  ["Night guard", "Quiet night. The good kind."],
];
/** Small plaques: x, street, and what they say. */
export const PLAQUES: [number, number, Line][] = [
  [760, 0, ["Plaque", "Here the machine was started for the first time. It said “hello world”."]],
  [1180, 0, ["Plaque", "Main Street. Everything begins here and is called from here."]],
  [700, 1, ["Plaque", "Thread Street. Many things happen here at once. Please wait for each other."]],
  [1380, 2, ["Plaque", "Cache Quay. What the city needs often is kept close to the water."]],
];

export const LANES = ["Old Road", "Oak Lane", "River Bank"];
/** The first time the world is turned over. */
export const VALLEY: Line = [
  R,
  "The valley. Everything the city was is still written here. A backup is only good if you can read it.",
];
