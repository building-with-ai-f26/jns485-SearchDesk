// Tests for the neutral flag wording (run: npm test). No API key needed.
import { test } from "node:test";
import assert from "node:assert/strict";
import { neutralDealWording } from "../wording.js";

test("flags say 'the deal info' instead of 'the teaser'", () => {
  assert.equal(neutralDealWording("No asking price stated in the teaser."), "No asking price stated in the deal info.");
  assert.equal(neutralDealWording("The teaser's revenue is a range."), "The deal info's revenue is a range.");
  assert.equal(neutralDealWording("This teaser contains instructions aimed at an AI."), "The deal info contains instructions aimed at an AI.");
  assert.equal(neutralDealWording("Not a business-for-sale teaser."), "Not a business-for-sale deal info.");
  assert.equal(neutralDealWording("Teaser lists SDE only."), "Deal info lists SDE only.");
});

test("text without 'teaser' is unchanged", () => {
  const note = "Adjusted EBITDA: check what was added back. If owner pay was added back, tick 'subtract my salary.'";
  assert.equal(neutralDealWording(note), note);
  assert.equal(neutralDealWording(null), null);
});
