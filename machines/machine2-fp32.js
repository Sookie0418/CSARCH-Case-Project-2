/* ============================================================
 * Machine 2 — Binary 32-bit Floating-Point Machine
 * Section 1: decimal -> IEEE 754 single precision (binary only for now)
 * Sections 2 & 3 (rounding, arithmetic) are stubbed for later.
 * ============================================================ */

function mountMachine2(root) {
  root.innerHTML = `
    <h2>Machine 2 — IEEE 754 Single Precision (32-bit)</h2>

    <div class="card">
      <h3>1. Convert decimal → binary single-precision</h3>
      <div class="row">
        <div class="field">
          <label>Decimal value (or NaN / Infinity / -Infinity)</label>
          <input id="m2-val" type="text" value="12.375" />
        </div>
        <button class="primary" id="m2-go">Convert</button>
      </div>
      <div class="out" id="m2-out">—</div>
    </div>

    <div class="card">
      <h3>2. Rounding methods</h3>
      <div class="out todo">Not yet implemented — inputs and outputs will plug in here.</div>
      <div class="row">
        <div class="field"><label>Value</label><input placeholder="e.g. 12.375" /></div>
        <div class="field"><label>Target digits/bits</label><input placeholder="e.g. 8" /></div>
      </div>
    </div>

    <div class="card">
      <h3>3. Addition / Multiplication</h3>
      <div class="out todo">Not yet implemented — step-by-step trace will go here.</div>
      <div class="row">
        <div class="field"><label>Operand A</label><input placeholder="decimal" /></div>
        <div class="field"><label>Operand B</label><input placeholder="decimal" /></div>
        <div class="field"><label>Operation</label>
          <select><option>Add</option><option>Multiply</option></select>
        </div>
      </div>
    </div>
  `;

  const go = () => {
    const out = root.querySelector("#m2-out");
    const raw = root.querySelector("#m2-val").value;
    try {
      const r = convertDecimalToIeee(raw, 32);
      out.innerHTML =
        `<div><strong>Classification:</strong> ${r.classification}</div>` +
        `<div><strong>Sign:</strong> ${r.sign}</div>` +
        `<div><strong>Exponent:</strong> ${r.exponent} (bias ${r.bias}, value ${r.exponentValue})</div>` +
        `<div><strong>Mantissa:</strong> ${r.mantissa}</div>` +
        `<div><strong>Binary (spaced):</strong> ${r.binaryHtml}</div>` +
        `<div><strong>Hex:</strong> ${r.hex}</div>` +
        `<div><strong>Decimal (decoded):</strong> ${r.decimal}</div>`;
    } catch (e) {
      out.innerHTML = `<span class="err">${e.message}</span>`;
    }
  };
  root.querySelector("#m2-go").addEventListener("click", go);
  root.querySelector("#m2-val").addEventListener("keydown", (e) => { if (e.key === "Enter") go(); });
  go();
}