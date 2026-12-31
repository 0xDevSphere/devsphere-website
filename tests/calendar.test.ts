import assert from "node:assert/strict";
import test from "node:test";
import { headline } from "../src/story/calendar.ts";

const event = (title: string, date: string, more = {}) => ({
  id: title,
  title,
  date,
  until: "",
  time: "",
  place: "",
  link: "",
  note: "",
  announce: true,
  ...more,
});
const notice = { text: "Forms are open", link: "https://a.example", until: "2027-01-10" },
  now = new Date(2027, 0, 5, 12);
test("the next event of the coming month is announced, otherwise the notice", () => {
  const say = (events: ReturnType<typeof event>[], n = notice, at = now) => headline(events, n, at)?.text;
  assert.equal(say([event("Late", "2027-01-20"), event("Soon", "2027-01-08")]), "Soon, 8 January");
  assert.equal(say([event("Camp", "2027-01-04", { until: "2027-01-06" })]), "Camp, on now");
  assert.equal(say([event("Over", "2027-01-04"), event("Far", "2027-03-01")]), "Forms are open");
  assert.equal(say([event("Quiet", "2027-01-08", { announce: false })]), "Forms are open");
  assert.equal(say([], notice, new Date(2027, 0, 11, 12)), undefined, "the notice is over");
});
