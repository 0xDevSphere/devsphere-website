import assert from "node:assert/strict";
import test from "node:test";
import { ASKS, callName, chatsOf, whose } from "../src/story/city/chats.ts";

test("people are called by their name, not by a title or an initial", () => {
  for (const [name, called] of [
    ["Dr. Merin Thomas", "Dr. Merin"],
    ["DR Merin Thomas", "DR Merin"],
    ["N Priyanka", "Priyanka"],
    ["A. B. Kumar", "Kumar"],
    ["Amith Emmanuel", "Amith"],
    [" Yashas ", "Yashas"],
    ["Dr.", "Dr."],
    ["J", "J"],
  ])
    assert.equal(callName(name), called);
});
test("a drawn look is found by name, whatever the id", () => {
  const known = ["aishwarya", "merin", "priyanka"];
  assert.equal(whose("Aishwarya Kandukuri", known), "aishwarya");
  assert.equal(whose("Dr. Merin Thomas", known), "merin");
  assert.equal(whose("N Priyanka", known), "priyanka");
  assert.equal(whose("Somebody New", known), undefined);
});
test("everybody answers every question, by their role", () => {
  const [vice, head, founder, a, b, other] = chatsOf([
    "Vice President",
    "President",
    "Founder and Advisor",
    "Advisor",
    "Advisor",
    "Treasurer",
  ]);
  assert.match(head[1], /lead the club and its core team/);
  assert.notDeepEqual(vice, head);
  assert.match(founder[1], /founded/);
  assert.notDeepEqual(a, b, "two advisors do not say the same");
  for (const c of [vice, head, founder, a, b, other]) assert.equal(c.filter(Boolean).length, ASKS.length);
});
