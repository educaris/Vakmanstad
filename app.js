"use strict";

const STORAGE_KEY = "yahtzee-scoreboard-v1";

const UPPER_CATEGORIES = [
  { id: "aces", label: "Enen", max: 5 },
  { id: "twos", label: "Tweeën", max: 10 },
  { id: "threes", label: "Drieën", max: 15 },
  { id: "fours", label: "Vieren", max: 20 },
  { id: "fives", label: "Vijven", max: 25 },
  { id: "sixes", label: "Zessen", max: 30 },
];

const LOWER_CATEGORIES = [
  { id: "threeKind", label: "Drie gelijk", max: 30 },
  { id: "fourKind", label: "Vier gelijk", max: 30 },
  { id: "fullHouse", label: "Full house", max: 25 },
  { id: "smallStraight", label: "Kleine straat", max: 30 },
  { id: "largeStraight", label: "Grote straat", max: 40 },
  { id: "yahtzee", label: "Yahtzee", max: 50 },
  { id: "chance", label: "Kans", max: 30 },
];

const ALL_CATEGORIES = [...UPPER_CATEGORIES, ...LOWER_CATEGORIES];
const UPPER_BONUS_THRESHOLD = 63;
const UPPER_BONUS_VALUE = 35;

/** @type {{ players: Array<{ id: string, name: string, scores: Record<string, number|null> }> }} */
let state = loadState();

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.players)) return parsed;
    }
  } catch (err) {
    console.warn("Kon opgeslagen spel niet laden:", err);
  }
  return { players: [] };
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function makeId() {
  return Math.random().toString(36).slice(2, 10);
}

function emptyScores() {
  const scores = {};
  for (const cat of ALL_CATEGORIES) scores[cat.id] = null;
  return scores;
}

function addPlayer(name) {
  const trimmed = name.trim();
  if (!trimmed) return;
  state.players.push({ id: makeId(), name: trimmed, scores: emptyScores() });
  saveState();
  render();
}

function removePlayer(playerId) {
  state.players = state.players.filter((p) => p.id !== playerId);
  saveState();
  render();
}

function setScore(playerId, categoryId, rawValue) {
  const player = state.players.find((p) => p.id === playerId);
  if (!player) return;
  if (rawValue === "") {
    player.scores[categoryId] = null;
  } else {
    const num = Number(rawValue);
    if (Number.isNaN(num)) return;
    const cat = ALL_CATEGORIES.find((c) => c.id === categoryId);
    const clamped = Math.max(0, Math.min(cat.max, Math.round(num)));
    player.scores[categoryId] = clamped;
  }
  saveState();
  render();
}

function upperTotal(player) {
  return UPPER_CATEGORIES.reduce((sum, cat) => sum + (player.scores[cat.id] ?? 0), 0);
}

function upperBonus(player) {
  return upperTotal(player) >= UPPER_BONUS_THRESHOLD ? UPPER_BONUS_VALUE : 0;
}

function lowerTotal(player) {
  return LOWER_CATEGORIES.reduce((sum, cat) => sum + (player.scores[cat.id] ?? 0), 0);
}

function grandTotal(player) {
  return upperTotal(player) + upperBonus(player) + lowerTotal(player);
}

function render() {
  const emptyState = document.getElementById("empty-state");
  const tableWrapper = document.querySelector(".table-wrapper");
  emptyState.hidden = state.players.length > 0;
  tableWrapper.hidden = state.players.length === 0;

  renderHeader();
  renderBody();
  renderFooter();
}

function renderHeader() {
  const headerRow = document.getElementById("header-row");
  headerRow.innerHTML = '<th class="category-col">Categorie</th>';

  const totals = state.players.map(grandTotal);
  const maxTotal = totals.length ? Math.max(...totals) : -1;
  const hasWinner = state.players.length > 1 && maxTotal > 0;

  for (const player of state.players) {
    const th = document.createElement("th");
    th.className = "player-col";
    if (hasWinner && grandTotal(player) === maxTotal) th.classList.add("winner");

    const nameSpan = document.createElement("span");
    nameSpan.textContent = player.name;
    th.appendChild(nameSpan);

    const removeBtn = document.createElement("button");
    removeBtn.className = "remove-player";
    removeBtn.title = `Verwijder ${player.name}`;
    removeBtn.textContent = "✕";
    removeBtn.addEventListener("click", () => {
      if (confirm(`Speler "${player.name}" verwijderen?`)) removePlayer(player.id);
    });
    th.appendChild(removeBtn);

    headerRow.appendChild(th);
  }
}

function renderBody() {
  const body = document.getElementById("score-body");
  body.innerHTML = "";

  appendSectionLabel(body, "Bovenste sectie");
  for (const cat of UPPER_CATEGORIES) appendCategoryRow(body, cat);
  appendUpperSubtotalRow(body);
  appendBonusRow(body);

  appendSectionLabel(body, "Onderste sectie");
  for (const cat of LOWER_CATEGORIES) appendCategoryRow(body, cat);
}

function appendSectionLabel(body, label) {
  const tr = document.createElement("tr");
  tr.className = "section-label";
  const td = document.createElement("td");
  td.textContent = label;
  td.colSpan = 1 + state.players.length;
  tr.appendChild(td);
  body.appendChild(tr);
}

function appendCategoryRow(body, cat) {
  const tr = document.createElement("tr");
  const labelTd = document.createElement("td");
  labelTd.className = "category-col";
  labelTd.textContent = `${cat.label} (max ${cat.max})`;
  tr.appendChild(labelTd);

  for (const player of state.players) {
    const td = document.createElement("td");
    const input = document.createElement("input");
    input.type = "number";
    input.className = "score-input";
    input.min = "0";
    input.max = String(cat.max);
    input.value = player.scores[cat.id] ?? "";
    input.addEventListener("change", (e) => setScore(player.id, cat.id, e.target.value));
    td.appendChild(input);
    tr.appendChild(td);
  }
  body.appendChild(tr);
}

function appendUpperSubtotalRow(body) {
  const tr = document.createElement("tr");
  const labelTd = document.createElement("td");
  labelTd.className = "category-col";
  labelTd.textContent = "Subtotaal boven";
  tr.appendChild(labelTd);
  for (const player of state.players) {
    const td = document.createElement("td");
    td.className = "readonly-cell";
    td.textContent = upperTotal(player);
    tr.appendChild(td);
  }
  body.appendChild(tr);
}

function appendBonusRow(body) {
  const tr = document.createElement("tr");
  tr.classList.add("bonus-row");
  const labelTd = document.createElement("td");
  labelTd.className = "category-col";
  labelTd.textContent = `Bonus (bij ≥${UPPER_BONUS_THRESHOLD}: +${UPPER_BONUS_VALUE})`;
  tr.appendChild(labelTd);
  for (const player of state.players) {
    const td = document.createElement("td");
    td.textContent = upperBonus(player);
    tr.appendChild(td);
  }
  body.appendChild(tr);
}

function renderFooter() {
  const foot = document.getElementById("score-foot");
  foot.innerHTML = "";

  const lowerRow = document.createElement("tr");
  const lowerLabel = document.createElement("td");
  lowerLabel.className = "category-col";
  lowerLabel.textContent = "Subtotaal onder";
  lowerRow.appendChild(lowerLabel);
  for (const player of state.players) {
    const td = document.createElement("td");
    td.textContent = lowerTotal(player);
    lowerRow.appendChild(td);
  }
  foot.appendChild(lowerRow);

  const totals = state.players.map(grandTotal);
  const maxTotal = totals.length ? Math.max(...totals) : -1;
  const hasWinner = state.players.length > 1 && maxTotal > 0;

  const totalRow = document.createElement("tr");
  totalRow.className = "grand-total";
  const totalLabel = document.createElement("td");
  totalLabel.className = "category-col";
  totalLabel.textContent = "Totaal";
  totalRow.appendChild(totalLabel);
  for (const player of state.players) {
    const td = document.createElement("td");
    const total = grandTotal(player);
    td.textContent = total;
    if (hasWinner && total === maxTotal) td.classList.add("winner");
    totalRow.appendChild(td);
  }
  foot.appendChild(totalRow);
}

function setupControls() {
  const nameInput = document.getElementById("new-player-name");
  const addBtn = document.getElementById("add-player-btn");
  const newGameBtn = document.getElementById("new-game-btn");

  const submitNewPlayer = () => {
    addPlayer(nameInput.value);
    nameInput.value = "";
    nameInput.focus();
  };

  addBtn.addEventListener("click", submitNewPlayer);
  nameInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") submitNewPlayer();
  });

  newGameBtn.addEventListener("click", () => {
    if (state.players.length === 0) return;
    if (confirm("Alle scores wissen en een nieuw spel starten met dezelfde spelers?")) {
      for (const player of state.players) player.scores = emptyScores();
      saveState();
      render();
    }
  });
}

setupControls();
render();
