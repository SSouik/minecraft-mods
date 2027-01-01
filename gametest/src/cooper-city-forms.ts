// Cooper City forms (Core's src/forms.ts, 2027-01-01): on phones and iPads a form opened by a tap comes back at once
// "busy" (the tap's own screen is still closing), so Core's showForm() tries again every few ticks. A simulated
// player can't see or answer a form, so the check is Core's script event furn:form_retry_check <id> <busy times> [tries]:
// showForm() on a fake form that is busy that many times, answered with furn:form_retry_result {id, shows, canceled, reason}.
// What a script can't see stays an in-game check: the shop, House Kit and Mayor's Report forms opening on the iPad.
import { system } from "@minecraft/server";
import { Test } from "@minecraft/server-gametest";
import { expect, gametest, note } from "./harness.js";

const CLS = "cooper-city-forms";

interface RetryResult {
  id: string;
  shows: number;
  canceled: boolean;
  reason: string;
}
const results = new Map<string, RetryResult>();
system.afterEvents.scriptEventReceive.subscribe(
  (e) => {
    if (e.id !== "furn:form_retry_result") return;
    const r = JSON.parse(e.message) as RetryResult;
    results.set(r.id, r);
  },
  { namespaces: ["furn"] },
);

/** Each test its own id, since the tests run at the same time. */
async function check(test: Test, id: string, message: string, ticks: number): Promise<RetryResult> {
  results.delete(id);
  system.sendScriptEvent("furn:form_retry_check", `${id} ${message}`);
  for (let t = 0; t < ticks && !results.has(id); t++) await test.idle(1);
  const r = results.get(id);
  expect(r !== undefined, `Core didn't answer furn:form_retry_check ${id} ${message} in ${ticks} ticks`);
  return r!;
}

gametest(
  CLS,
  "form_opens_after_the_player_was_busy",
  async (test) => {
    // Busy 6 times (about 1.5 s of a closing screen), then it shows: 7 tries, not canceled.
    const r = await check(test, "busy6", "6", 100);
    note(test, "busy_then_shown", `shows ${r.shows}, canceled ${r.canceled}, reason "${r.reason}"`);
    expect(r.shows === 7, `the form was tried ${r.shows} times, expected 7 (6 busy, then shown)`);
    expect(!r.canceled, `the form ended canceled (${r.reason}) although the player was only busy 6 times`);
  },
  { maxTicks: 200 },
);

gametest(
  CLS,
  "form_gives_up_after_the_cap",
  async (test) => {
    // Always busy: it stops after the 4 tries asked for, still canceled UserBusy.
    const r = await check(test, "cap4", "1000 4", 100);
    note(test, "always_busy", `shows ${r.shows}, canceled ${r.canceled}, reason "${r.reason}"`);
    expect(r.shows === 4, `the form was tried ${r.shows} times, expected the cap of 4`);
    expect(r.canceled && r.reason === "UserBusy", `after the cap the answer was canceled ${r.canceled}, reason "${r.reason}"`);
  },
  { maxTicks: 200 },
);
