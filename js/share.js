// A game is { name, players: [name, ...], rounds: [[score per player], ...] }.
// Share link: # followed by base64url of the names (one per line), a zero byte, then every score
// as one comma-separated list. Scores only use the 15 characters below, so two fit in each byte.
// The player count says where each round ends.
// ponytail: deflate is shorter past ~20 rounds, but slower to copy (async) and longer below that

const scoreChars = "0123456789,-.e+"; // position 15 is padding

function encodeGame({ name, players, rounds }) {
  const bytes = [...new TextEncoder().encode([name, ...players].join("\n") + "\0")];
  const codes = Array.from(rounds.flat().join(), c => scoreChars.indexOf(c));
  for (let i = 0; i < codes.length; i += 2) {
    bytes.push(codes[i] << 4 | (codes[i + 1] ?? 15));
  }
  return btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

function decodeGame(text) {
  const bytes = Uint8Array.from(atob(text.replaceAll("-", "+").replaceAll("_", "/")), c => c.charCodeAt(0));
  const end = bytes.indexOf(0);
  const [name, ...players] = new TextDecoder("utf-8", { fatal: true }).decode(bytes.slice(0, end)).split("\n");
  const scores = [...bytes.slice(end + 1)].map(b => (scoreChars[b >> 4] ?? "") + (scoreChars[b & 15] ?? "")).join("");
  const flat = scores ? scores.split(",") : [];
  if (end < 0 || !players.length || flat.length % players.length) throw new Error("Incomplete link");

  const rounds = [];
  for (let i = 0; i < flat.length; i += players.length) {
    rounds.push(flat.slice(i, i + players.length).map(s => parseFloat(s) || 0));
  }
  return { name, players, rounds };
}

// Links made before the format above: ?game=Name&players=A,B&<timestamp>=1,2&...
function decodeOldLink(search) {
  // fromEntries keeps the last duplicate key, which repairs old links that had "?..." appended twice
  const { game: name, players, ...rounds } = Object.fromEntries(new URLSearchParams(search));
  const names = players.split(",");
  return {
    name,
    players: names,
    rounds: Object.entries(rounds)
      .filter(([key]) => /^\d+$/.test(key)) // skip tracking params such as fbclid
      .map(([, scores]) => {
        const values = scores.split(",");
        return names.map((_, p) => parseFloat(values[p]) || 0);
      }),
  };
}
