const storageKey = "gamesDataV3";
const $ = id => document.getElementById(id);

const state = JSON.parse(localStorage.getItem(storageKey)) ?? loadV2();
const selectedGame = () => state.games[state.selected];

// ponytail: colors repeat after 8 players; names are always shown beside them
const colors = ["#7db8ff", "#ff9384", "#ffd166", "#7ddba3", "#c9a2ff", "#6fe0e6", "#ff9ed8", "#ffab5e"];
const playerColor = p => colors[p % colors.length];

// Converts the previous storage format. The old key is left in place as a backup.
function loadV2() {
  const old = JSON.parse(localStorage.getItem("gamesDataV2"));
  return {
    selected: 0,
    games: (old?.games ?? []).map(g => ({
      name: g.name,
      players: g.players.map(p => p.name),
      rounds: g.rounds.map(r => r.scores.map(s => s.score || 0)),
    })),
  };
}

function addGame(game) {
  state.selected = state.games.push(game) - 1;
}

function importSharedGame() {
  const hash = location.hash.slice(1);
  const isOldLink = new URLSearchParams(location.search).has("players");
  if (!hash && !isOldLink) return;

  try {
    addGame(hash ? decodeGame(hash) : decodeOldLink(location.search));
  } catch {
    alert("That share link is incomplete, so the game couldn't be loaded.");
  }
  // Clear the link so a refresh doesn't import the game again
  history.replaceState(null, "", location.pathname);
}

function tableRow(heading, cells) {
  const tr = document.createElement("tr");
  const th = document.createElement("th");
  th.scope = "row";
  th.textContent = heading;
  tr.append(th, ...cells.map(text => {
    const td = document.createElement("td");
    td.textContent = text;
    return td;
  }));
  return tr;
}

function render() {
  const game = selectedGame();
  localStorage.setItem(storageKey, JSON.stringify(state));

  document.title = game ? `${game.name} - Game Scores` : "Game Scores";
  $("gameSelect").replaceChildren(
    ...state.games.map((g, i) => new Option(g.name, i, false, i === state.selected)));
  $("gameSelect").disabled = !game;
  $("empty").hidden = !!game;
  $("game").hidden = !game;
  if (!game) return;

  $("scoresHead").replaceChildren(...["#", ...game.players].map((text, i) => {
    const th = document.createElement("th");
    th.scope = "col";
    th.textContent = text;
    if (i) th.style.color = playerColor(i - 1);
    return th;
  }));
  $("scoresBody").replaceChildren(...game.rounds.map((round, i) => {
    const button = document.createElement("button");
    button.textContent = i + 1;
    button.ariaLabel = `Edit round ${i + 1}`;
    const tr = tableRow("", round);
    tr.firstChild.append(button);
    tr.addEventListener("click", () => openRound(i)); // also catches the button's click
    return tr;
  }));

  const standings = game.players
    // toFixed hides float noise such as 0.1 + 0.2 = 0.30000000000000004
    .map((name, p) => ({ name, p, total: +game.rounds.reduce((sum, r) => sum + r[p], 0).toFixed(6) }))
    .sort((a, b) => b.total - a.total);
  // Bars start at zero, or at the lowest total when it's negative, so a longer bar is always ahead
  const low = Math.min(0, standings.at(-1).total);
  const range = standings[0].total - low || 1;
  $("leaderboard").replaceChildren(...standings.map(({ name, p, total }) => {
    const tr = tableRow(name, ["", total]);
    const bar = document.createElement("div");
    bar.style.width = `${(total - low) / range * 100}%`;
    bar.style.background = playerColor(p);
    tr.cells[0].style.color = playerColor(p);
    tr.cells[1].append(bar);
    return tr;
  }));

  // Last, once the leaderboard has taken its space
  $("scores").scrollTop = $("scores").scrollHeight;
}

$("gameSelect").addEventListener("change", e => {
  state.selected = e.target.selectedIndex;
  render();
});

$("newGame").addEventListener("click", () => $("gameDialog").showModal());

$("gameForm").addEventListener("submit", e => {
  const name = $("gameName").value.trim();
  const players = [...new Set($("gamePlayers").value.split("\n").map(p => p.trim()).filter(Boolean))];
  if (!name || !players.length) return e.preventDefault();

  addGame({ name, players, rounds: [] });
  e.target.reset();
  render();
});

let editing; // index of the round in the dialog; one past the end means a new round

function openRound(index) {
  const { players, rounds } = selectedGame();
  editing = index;
  $("roundDialogTitle").textContent = rounds[index] ? `Edit round ${index + 1}` : "Add round";
  $("roundInputs").replaceChildren(...players.map((name, p) => {
    const label = document.createElement("label");
    const input = document.createElement("input");
    // No inputMode: iOS's decimal keypad has no minus key
    input.type = "number";
    input.step = "any";
    input.placeholder = "0";
    input.value = rounds[index]?.[p] ?? "";
    input.addEventListener("focus", () => input.select());
    label.style.color = playerColor(p);
    label.append(name, input);
    return label;
  }));
  $("roundDialog").showModal();
}

$("addRound").addEventListener("click", () => openRound(selectedGame().rounds.length));

$("saveRound").addEventListener("click", () => {
  const inputs = [...$("roundInputs").querySelectorAll("input")];
  const { rounds } = selectedGame();
  const isNew = editing === rounds.length;
  const scrollTop = $("scores").scrollTop;
  rounds[editing] = inputs.map(i => parseFloat(i.value) || 0);
  $("roundDialog").close();
  render();
  if (!isNew) $("scores").scrollTop = scrollTop; // stay at the edited round
});

$("copyLink").addEventListener("click", async () => {
  const url = `${location.origin}${location.pathname}#${encodeGame(selectedGame())}`;
  try {
    await navigator.clipboard.writeText(url);
    $("copyLink").textContent = "Copied!";
    setTimeout(() => $("copyLink").textContent = "Copy link", 2000);
  } catch {
    prompt("Copy this link:", url);
  }
});

$("deleteGame").addEventListener("click", () => {
  if (!confirm(`Delete "${selectedGame().name}" and all its scores? This can't be undone.`)) return;
  state.games.splice(state.selected, 1);
  state.selected = 0;
  render();
});

// A link pasted into an already open tab only changes the hash, without a reload
addEventListener("hashchange", () => {
  importSharedGame();
  render();
});

importSharedGame();
render();
