/* ============================================================
 * Machine 1 — Integer Machine
 * Section 1: decimal -> unsigned & signed binary (working)
 * Section 2: multiplier / non-restoring divider (stubbed)
 * ============================================================ */

function toBinaryString(n, bits) {
  let s = (n < 0n ? n + (1n << BigInt(bits)) : n).toString(2);
  return s.padStart(bits, "0");
}

function mountMachine1(root) {
  root.innerHTML = `
    <h2>Machine 1 — Integer Machine</h2>

    <div class="card">
      <h3>1. Decimal → unsigned & signed binary</h3>
      <div class="row">
        <div class="field"><label>Decimal</label><input id="m1-val" type="text" value="42" /></div>
        <div class="field"><label>Data size (bits)</label><input id="m1-bits" type="number" value="8" min="2" /></div>
        <button class="primary" id="m1-go">Convert</button>
      </div>
      <div class="out" id="m1-out">—</div>
    </div>

    <div class="card">
      <h3>2. Sequential binary multiplier / non-restoring divider</h3>
      <div class="out todo">Step-by-step trace goes here once implemented.</div>
      <div class="row">
        <div class="field"><label>Operand A</label><input placeholder="decimal or binary" /></div>
        <div class="field"><label>Operand B</label><input placeholder="decimal or binary" /></div>
        <div class="field"><label>Data size</label><input type="number" value="8" /></div>
        <div class="field"><label>Operation</label>
          <select><option>Multiply</option><option>Divide (non-restoring)</option></select>
        </div>
      </div>
    </div>
  `;

  root.querySelector("#m1-go").addEventListener("click", () => {
    const out = root.querySelector("#m1-out");
    try {
      const bits = parseInt(root.querySelector("#m1-bits").value, 10);
      if (!Number.isInteger(bits) || bits < 2) throw new Error("Data size must be ≥ 2 bits.");
      const raw = root.querySelector("#m1-val").value.trim();
      if (!/^-?\d+$/.test(raw)) throw new Error("Input must be an integer.");
      const n = BigInt(raw);

      const uMin = 0n, uMax = (1n << BigInt(bits)) - 1n;
      const sMin = -(1n << BigInt(bits - 1)), sMax = (1n << BigInt(bits - 1)) - 1n;

      const lines = [];
      if (n >= uMin && n <= uMax) {
        lines.push(`<div><strong>Unsigned (${bits}-bit):</strong> <span class="mono">${toBinaryString(n, bits)}</span></div>`);
      } else {
        lines.push(`<div class="err">Unsigned out of range [${uMin}, ${uMax}].</div>`);
      }
      if (n >= sMin && n <= sMax) {
        lines.push(`<div><strong>Signed (${bits}-bit, two's complement):</strong> <span class="mono">${toBinaryString(n, bits)}</span></div>`);
      } else {
        lines.push(`<div class="err">Signed out of range [${sMin}, ${sMax}].</div>`);
      }
      out.innerHTML = lines.join("");
    } catch (e) {
      out.innerHTML = `<span class="err">${e.message}</span>`;
    }
  });
}