// What every script on the home page shares.
import type { dress, startStory } from "../story/index";
import type { Span } from "../story/calendar";

export type Story = Exclude<Awaited<ReturnType<typeof startStory>>, false>;
declare global {
  interface Window {
    __load: { set(p: number): void; end(cb: () => void): void; skip(): void };
    __story?: Story;
    __sound?: object;
    __arcade?: object;
    __today(d: Date): typeof dress.now;
  }
}
export const $ = <T extends Element>(q: string) => document.querySelector<T>(q)!;
export const root = document.documentElement;
export const live = JSON.parse($("#live").textContent!) as {
  events: {
    title: string;
    date: string;
    until: string;
    time: string;
    place: string;
    link: string;
    note: string;
    announce: boolean;
  }[];
  notice: { text: string; link: string; until: string };
  feasts: Span[];
};
