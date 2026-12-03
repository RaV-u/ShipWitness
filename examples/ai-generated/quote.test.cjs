// quote.test.cjs
/* eslint @typescript-eslint/no-require-imports: off */
// Run: node --test quote.test.cjs
// Set QUOTE_IMPL=./fixed.cjs to test the fixed implementation.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { quote } = require(process.env.QUOTE_IMPL || "./broken.cjs");

test("quote(3) returns 750 cents", () => {
  assert.equal(quote(3), 750);
});
