// Everything the game says. Short and plain; who speaks, and what.
export type Line = [who: string, text: string];
const R = "Raven";

export const AFTER: Line[] = [
  [R, "This side is broken. The valley on the other side is not. When I am stuck here, I turn the world over."],
];
/** The one thing to do now. `turn` is said when it has to be done on the other side. */
export const GOAL = {
  workshops: {
    go: "Take the lost commit",
    past: "Walk past the break",
    turn: ["The street is broken here. Go round through the valley", "You are past it. Go back to the city"],
  },
  choice: { go: "Save one of them", turn: ["", "Go back to the city"] },
  archive: { go: "Take the torn commit", turn: ["The other half is in the valley", "The other half is in the city"] },
  oak: {
    go: "Touch the signs: fork, commit, review, merge",
    read: "Read the signs at the oak",
    turn: ["These signs are broken. Read them in the valley", "Fork, commit, review, merge. Now do it in the city"],
  },
  arcade: {
    go: "Win one game in the arcade",
    light: "Light the old lamp",
    turn: ["No power. The lamp for it is in the valley", "The power is back. Go back to the city"],
  },
  crew: { go: "Say hello to the crew", turn: ["The crew live in the valley", ""] },
  pier: { go: "Somebody is out on the pier", turn: ["", "The pier is in the city"] },
};
export const DARK: Line = [R, "No power. Its old lamps stand on the other side."];
/** Said the first time she comes near a broken place. */
export const INTRO: Record<string, Line> = {
  workshops: [R, "The workshops. Their commit lies behind the break."],
  choice: [R, "Two of them, and the letters are eating both. My light can only hold one."],
  archive: [R, "The archive. This commit was torn in two. One half is here, the other in the valley."],
  oak: ["Owl", "A push with no review. That is how this began. Do you still know the right order?"],
  arcade: [R, "The arcade is dark. Both worlds hang on one wire. Light one, and the other wakes up."],
  crew: [R, "The crew keep copies of everything. They live on the other side."],
};
/** After the choice. */
export const SAVED: Record<"fox" | "wolf", Line[]> = {
  fox: [
    [R, "I am sorry, wolf. I had only one light."],
    [R, "Come on, little fox. You know these streets. Show me the way."],
  ],
  wolf: [
    [R, "I am sorry, fox. I had only one light."],
    [R, "Come on, wolf. You know these streets. Show me the way."],
  ],
};
/** What each saved commit tells about the push, in the order they are found. */
export const CLUES: Line[][] = [
  [[R, "One commit is back. And it carries a note: the push came from inside the city."]],
  [[R, "Two. The log says it was this person’s very first push."]],
  [[R, "Three. They typed “force” because an old guide told them to. That is no attack."]],
  [[R, "Four. There is one light that never went out. Down at the pier."]],
  [
    [R, "All five. The history is whole again."],
    [R, "And the pier is back. Somebody is still out there."],
  ],
];
export const WRONG: Line = ["Owl", "Not yet. Something has to come before that."];

export const MEET: Line[] = [
  ["Someone", "Please stay away. I broke everything."],
  ["Someone", "It was my first day. My push was refused, so I forced it. Then all the lights went out."],
];
export const ASK = [
  ["You should have known better.", "harsh"],
  ["Show me what you typed.", "kind"],
] as const;
export const HARSH: Line[] = [
  ["Someone", "I know. That is why I am sitting out here."],
  [R, "(That did not help. I was new once, too.)"],
];
export const KIND: Line[] = [
  ["Someone", "You are not angry?"],
  [R, "Everybody breaks something. I once deleted the moon."],
  [R, "It is only lost if nobody helps you look. I have the five commits. You push them."],
  ["Someone", "git push. No force this time."],
];
export const END: Line[] = [
  ["Someone", "It worked! They are all still here!"],
  [R, "The city is one commit bigger than before. That one is yours."],
];

export const STREETS = ["Main Street", "Branch Street", "Merge Quay"];
/** People in the street, before the city is whole again and after. */
export const TALK: Line[] = [
  ["Baker", "I came back mid-sentence. What year is it on your branch?"],
  ["Student", "My window was grey for an hour. I wrote my first README under that window."],
  ["Tram driver", "The tram stops wherever the history stops. Give me back the rails and I will drive."],
  ["Neighbour", "They say you were a raven once. They say you still are."],
  ["Student", "I signed up for the hackathon and forgot what I wanted to build. Now I remember."],
  ["Painter", "I paint the shop signs. Somebody pushed over them and my name went too."],
  ["Night guard", "I saw someone run to the pier before the lights went out. They were crying."],
  ["Student", "Nobody here started as an expert. The baker still writes “fix” as a commit message."],
  ["Neighbour", "This tree was planted with the first commit. It has never lost a branch."],
];
export const AFTERWARDS: Line[] = [
  ["Baker", "All lights on, all bread in. Thank you."],
  ["Student", "The new one from the pier is in my workshop. They ask the best questions."],
  ["Tram driver", "On time for the first time since the push."],
  ["Neighbour", "There is a new window lit in the archive. Is it yours?"],
  ["Student", "Next week I make my first pull request. I am only a little scared."],
  ["Night guard", "Quiet night. The good kind."],
];
/** Small plaques: x, street, and what they say. */
export const PLAQUES: [number, number, Line][] = [
  [760, 0, ["Plaque", "Here the first commit was made. Its message was “hello world”. The whole city stands on it."]],
  [1180, 0, ["Plaque", "Main Street. Whatever is here has been read by someone else first."]],
  [700, 1, ["Plaque", "Branch Street. Built so that people could try things without breaking Main Street."]],
  [1380, 2, ["Plaque", "Merge Quay. Two rivers of work met here, with conflicts. They were talked through."]],
];

export const LANES = ["Old Road", "Oak Lane", "River Bank"];
/** The first time the world is turned over. */
export const VALLEY: Line = [R, "The valley. The city grew out of this. Nobody can force a push here."];
