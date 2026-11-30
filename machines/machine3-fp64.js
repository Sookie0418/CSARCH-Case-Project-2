/* machines/machine3-fp64.js */
function mountMachine3(root) {
  root.innerHTML = `
    <h2>Machine 3 — IEEE 754 Double Precision (64-bit)</h2>
    <div class="card">
      <h3>1. Convert decimal → binary double-precision</h3>
      <div class="row">
        <div class="field">
          <label>Decimal value</label>
          <input id="m3-val" type="text" value="12.375" />
        </div>
        <button class="primary" id="m3-go">Convert</button>
      </div>
      <div class="out" id="m3-out">—</div>
    </div>
    
    <div class="card">
      <h3>2. Rounding methods</h3>
      <div class="out todo">Not yet implemented.</div>
    </div>

    <div class="card">
      <h3>3. Addition / Multiplication</h3>
      <div class="out todo">Not yet implemented.</div>
    </div>
  `;

  const go = () => {
    const out = root.querySelector("#m3-out");
    const raw = root.querySelector("#m3-val").value;
    try {
      // Notice we pass 64 instead of 32 here
      const r = convertDecimalToIeee(raw, 64); 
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
  root.querySelector("#m3-go").addEventListener("click", go);
  root.querySelector("#m3-val").addEventListener("keydown", (e) => { if (e.key === "Enter") go(); });
  go();
}