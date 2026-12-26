// Run with: node test.js
const assert = require("node:assert");
require("node:vm").runInThisContext(require("node:fs").readFileSync(__dirname + "/js/share.js", "utf8"));

const game = {
  name: "Gin, Rummy + 50%/50",
  players: ["Ann Lee", "Zoë", "A&B=C#1"],
  rounds: [[10, -5, 0], [2.5, 0, 0], [0, 0, 0]],
};
assert.deepEqual(decodeGame(encodeGame(game)), game);
assert.match(encodeGame(game), /^[\w-]+$/); // needs no escaping in a URL

const odd = { name: "🎲", players: ["A"], rounds: [[1e21], [-1e-7], [0]] };
assert.deepEqual(decodeGame(encodeGame(odd)), odd);

const empty = { name: "New", players: ["A"], rounds: [] };
assert.deepEqual(decodeGame(encodeGame(empty)), empty);

assert.throws(() => decodeGame("section-name"));
assert.throws(() => decodeGame("not a link!"));
assert.throws(() => decodeGame(encodeGame(game).slice(0, 20))); // cut off in the names
assert.throws(() => decodeGame(encodeGame(game).slice(0, -8))); // cut off mid-round

const old = "?game=Go+Fish&players=A%2CB&1756000000000=1%2C2&1756000001000=3%2C-4.5";
const expected = { name: "Go Fish", players: ["A", "B"], rounds: [[1, 2], [3, -4.5]] };
assert.deepEqual(decodeOldLink(old), expected);
assert.deepEqual(decodeOldLink(old + "&fbclid=abc"), expected);
assert.deepEqual(decodeOldLink(old + old), expected); // old copy button could append the query twice

console.log("ok");
