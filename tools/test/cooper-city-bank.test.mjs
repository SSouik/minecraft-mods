// Cooper City bank (Core's src/bank.ts), read from the source and the real packs: what the GameTests can't see.
// - The townsperson shows "Bank" for a banker: an interaction before the hello, running the same furn:talk event
//   the script answers, only for the banker job.
// - The balance is kept in the property the Mayor's Report reads.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { repoRoot } from "../addons.mjs";

const read = (...p) => readFileSync(join(repoRoot, ...p), "utf8").replace(/\r\n/g, "\n");
const readJson = (...p) => JSON.parse(read(...p).replace(/^\uFEFF/, ""));
const core = (f) => read("Cooper-City-Core", "src", f);

test("a banker shows Bank, which runs the same tap event as the hello", () => {
  const entity = readJson("Cooper-City-Life", "packs", "BP", "entities", "townsperson.json")["minecraft:entity"];
  assert.ok(entity.description.properties["furn:job"].values.includes("banker"), "the townsperson has no banker job");
  assert.match(core("townspeople.ts"), /export const JOBS = \[[^\]]*"banker"/, "banker is not in JOBS");
  const interactions = entity.components["minecraft:interact"].interactions;
  const bank = interactions.findIndex((i) => i.interact_text === "action.interact.furn_bank");
  const hello = interactions.findIndex((i) => i.interact_text === "action.interact.furn_talk");
  assert.ok(bank >= 0 && bank < hello, "the Bank interaction comes before the hello (the first that matches wins)");
  assert.equal(interactions[bank].on_interact.event, interactions[hello].on_interact.event, "Bank runs furn:talk too: the script decides");
  const filters = JSON.stringify(interactions[bank].on_interact.filters);
  assert.ok(filters.includes('"value":"banker"') && !filters.includes('"value":"grocer"'), "Bank is for the banker only");
  for (const item of ["name_tag", "furn:goodbye_wave"]) assert.ok(filters.includes(item), `Bank would hide the ${item} interaction`);
  assert.ok(filters.includes("furn:kid"), "kids never keep a bank");
  assert.ok(read("Cooper-City-Life", "packs", "RP", "texts", "en_US.lang").includes("action.interact.furn_bank=Bank\n"));
  assert.match(core("bank.ts"), /jobOf\(keeper\) === "banker"/, "bank.ts doesn't check for the banker");
});

test("the balance is the property the Mayor's Report reads", () => {
  assert.match(core("mayor.ts"), /export const BANK_BALANCE_PROPERTY = "furn:bank_balance";/);
  assert.match(core("mayor.ts"), /numberProperty\(player, BANK_BALANCE_PROPERTY\)/, "the report doesn't read the balance");
  assert.match(core("bank.ts"), /import \{ BANK_BALANCE_PROPERTY/, "bank.ts doesn't use the mayor's property");
});
