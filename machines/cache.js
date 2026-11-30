/* ============================================================
 * Machines 6-9 — Cache Memory Simulators
 * Fully working: config, test-case generators, LRU/MRU, stats,
 * final snapshot + step log. Animation toggle can be added later.
 * ============================================================ */

const MACHINE_CONFIGS = {
  m6: { title: "Machine 6 — Fully Associative: LRU vs MRU", ways: "FA" },
  m7: { title: "Machine 7 — 4-Way Set Associative: LRU vs MRU", ways: 4 },
  m8: { title: "Machine 8 — Direct Mapped vs FA+MRU", ways: "DM-vs-FA" },
  m9: { title: "Machine 9 — 8-Way Set Associative: LRU vs MRU", ways: 8 },
};

function generateSequence(kind, n) {
  const seq = [];
  if (kind === "sequential") {
    for (let r = 0; r < 2; r++) for (let i = 0; i < 2 * n; i++) seq.push(i);
  } else if (kind === "mid-repeat") {
    for (let i = 0; i < n; i++) seq.push(i);
    for (let r = 0; r < 2; r++) for (let i = 0; i < 2 * n; i++) seq.push(i);
    for (let i = n - 1; i >= 0; i--) seq.push(i);
    for (let i = 2 * n - 1; i >= 0; i--) seq.push(i);
    for (let r = 0; r < 2; r++) for (let i = 2 * n - 1; i >= 0; i--) seq.push(i);
  } else if (kind === "random") {
    for (let i = 0; i < 64; i++) seq.push(Math.floor(Math.random() * 1024));
  } else {
    throw new Error("Unknown sequence kind: " + kind);
  }
  return seq;
}

function simulateCache({ sequence, numBlocks, blockSize, ways, policy }) {
  const isFA = ways === "FA";
  const isDM = ways === "DM";
  const numSets = isFA ? 1 : (isDM ? numBlocks : numBlocks / ways);
  const associativity = isFA ? numBlocks : (isDM ? 1 : ways);

  // Each set: array of { valid, tag, lastUsed }
  const sets = Array.from({ length: numSets }, () =>
    Array.from({ length: associativity }, () => ({ valid: false, tag: -1, lastUsed: 0 }))
  );

  let hits = 0, misses = 0, clock = 0;
  const log = [];

  for (const blockAddr of sequence) {
    clock++;
    // For DM: set = blockAddr % numBlocks, tag = blockAddr
    // For FA: set = 0, tag = blockAddr
    // For N-way: set = blockAddr % numSets, tag = blockAddr
    const setIdx = isFA ? 0 : (blockAddr % numSets);
    const tag = blockAddr;
    const set = sets[setIdx];

    let hit = -1;
    for (let w = 0; w < set.length; w++) {
      if (set[w].valid && set[w].tag === tag) { hit = w; break; }
    }

    if (hit >= 0) {
      hits++;
      set[hit].lastUsed = clock;
      log.push({ access: blockAddr, set: setIdx, result: "HIT", way: hit });
    } else {
      misses++;
      // find invalid first
      let slot = set.findIndex((w) => !w.valid);
      if (slot < 0) {
        // evict per policy
        if (policy === "LRU") slot = set.reduce((a, w, i) => (w.lastUsed < set[a].lastUsed ? i : a), 0);
        else if (policy === "MRU") slot = set.reduce((a, w, i) => (w.lastUsed > set[a].lastUsed ? i : a), 0);
        else slot = 0;
      }
      set[slot] = { valid: true, tag, lastUsed: clock };
      log.push({ access: blockAddr, set: setIdx, result: "MISS", way: slot });
    }
  }

  const total = hits + misses;
  const HIT_TIME = 1, MISS_PENALTY = 10 + blockSize;
  const totalTime = hits * HIT_TIME + misses * (HIT_TIME + MISS_PENALTY);
  return {
    hits, misses, total,
    hitRate: hits / total,
    missRate: misses / total,
    amat: totalTime / total,
    totalTime,
    sets,
    log,
  };
}

function renderCacheResult(container, result, numBlocks) {
  const grid = result.sets.map((set, si) => {
    const cells = set.map((w, wi) =>
      `<div class="cache-cell ${w.valid ? "valid" : ""}">set ${si}<br>way ${wi}<br>${w.valid ? "tag " + w.tag : "—"}</div>`
    ).join("");
    return cells;
  }).join("");

  const logRows = result.log.map((l) =>
    `<tr><td>${l.access}</td><td>${l.set}</td><td>${l.result}</td><td>${l.way}</td></tr>`
  ).join("");

  container.innerHTML = `
    <div class="stats">
      <div class="stat"><div class="k">Total accesses</div><div class="v">${result.total}</div></div>
      <div class="stat"><div class="k">Hits</div><div class="v">${result.hits}</div></div>
      <div class="stat"><div class="k">Misses</div><div class="v">${result.misses}</div></div>
      <div class="stat"><div class="k">Hit rate</div><div class="v">${(result.hitRate * 100).toFixed(2)}%</div></div>
      <div class="stat"><div class="k">Miss rate</div><div class="v">${(result.missRate * 100).toFixed(2)}%</div></div>
      <div class="stat"><div class="k">AMAT</div><div class="v">${result.amat.toFixed(2)} cycles</div></div>
      <div class="stat"><div class="k">Total access time</div><div class="v">${result.totalTime} cycles</div></div>
    </div>
    <h3>Final cache snapshot</h3>
    <div class="cache-grid">${grid}</div>
    <h3>Trace log</h3>
    <div style="max-height:300px;overflow:auto;">
      <table class="trace">
        <thead><tr><th>Access</th><th>Set</th><th>Result</th><th>Way</th></tr></thead>
        <tbody>${logRows}</tbody>
      </table>
    </div>
  `;
}

function mountCache(root, machineKey) {
  const cfg = MACHINE_CONFIGS[machineKey];
  const dual = cfg.ways !== "DM-vs-FA";
  root.innerHTML = `
    <h2>${cfg.title}</h2>
    <div class="card">
      <h3>Configuration</h3>
      <div class="row">
        <div class="field"><label>Block size (words, power of 2)</label>
          <input id="${machineKey}-bs" type="number" value="4" min="2" step="2" /></div>
        <div class="field"><label>Cache blocks (power of 2)</label>
          <input id="${machineKey}-nb" type="number" value="8" min="4" step="4" /></div>
        <div class="field"><label>Test case</label>
          <select id="${machineKey}-tc">
            <option value="sequential">Sequential</option>
            <option value="mid-repeat">Mid-repeat</option>
            <option value="random">Random (64)</option>
          </select>
        </div>
        <button class="primary" id="${machineKey}-go">Run</button>
      </div>
      <div class="out" id="${machineKey}-out">—</div>
    </div>
  `;

  root.querySelector(`#${machineKey}-go`).addEventListener("click", () => {
    const out = root.querySelector(`#${machineKey}-out`);
    try {
      const blockSize = Number(root.querySelector(`#${machineKey}-bs`).value);
      const numBlocks = Number(root.querySelector(`#${machineKey}-nb`).value);
      const tc = root.querySelector(`#${machineKey}-tc`).value;
      if ((blockSize & (blockSize - 1)) !== 0 || blockSize < 2) throw new Error("Block size must be a power of 2 ≥ 2.");
      if ((numBlocks & (numBlocks - 1)) !== 0 || numBlocks < 4) throw new Error("Cache blocks must be a power of 2 ≥ 4.");

      const seq = generateSequence(tc, numBlocks);

      if (dual) {
        const policy1 = "LRU", policy2 = "MRU";
        const r1 = simulateCache({ sequence: seq, numBlocks, blockSize, ways: cfg.ways, policy: policy1 });
        const r2 = simulateCache({ sequence: seq, numBlocks, blockSize, ways: cfg.ways, policy: policy2 });
        out.innerHTML = `
          <h3>${policy1}</h3>`;
        renderCacheResult(out, r1, numBlocks);
        const wrap = document.createElement("div");
        wrap.innerHTML = `<h3>${policy2}</h3>`;
        out.appendChild(wrap);
        const sub = document.createElement("div");
        renderCacheResult(sub, r2, numBlocks);
        out.appendChild(sub);
      } else {
        const rFA = simulateCache({ sequence: seq, numBlocks, blockSize, ways: "FA", policy: "MRU" });
        const rDM = simulateCache({ sequence: seq, numBlocks, blockSize, ways: "DM", policy: "LRU" });
        out.innerHTML = `<h3>Direct Mapped</h3>`;
        renderCacheResult(out, rDM, numBlocks);
        const wrap = document.createElement("div");
        wrap.innerHTML = `<h3>Fully Associative + MRU</h3>`;
        out.appendChild(wrap);
        const sub = document.createElement("div");
        renderCacheResult(sub, rFA, numBlocks);
        out.appendChild(sub);
      }
    } catch (e) {
      out.innerHTML = `<span class="err">${e.message}</span>`;
    }
  });
}