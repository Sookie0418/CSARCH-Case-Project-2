/* ============================================================
 * Machine 3 — IEEE 754 Double Precision Logic
 * ============================================================ */

function decimalToBits(num) {
  const f = new Float64Array([num]); 
  const u = new BigUint64Array(f.buffer);
  return u[0].toString(2).padStart(64, "0");
}

function classifyIeee(bits) {
  const exp = bits.slice(1, 12); 
  const mant = bits.slice(12);
  if (/^1+$/.test(exp) && /^0+$/.test(mant)) return "Infinity";
  if (/^1+$/.test(exp) && !/^0+$/.test(mant)) return "NaN";
  if (/^0+$/.test(exp) && /^0+$/.test(mant)) return "Zero";
  if (/^0+$/.test(exp)) return "Subnormal";
  return "Normal";
}

function parseDecimalInput(raw) {
  const t = String(raw).trim();
  if (t === "NaN") return NaN;
  if (t === "Infinity" || t === "+Infinity") return Infinity;
  if (t === "-Infinity") return -Infinity;
  const n = Number(t); 
  if (Number.isNaN(n) && t !== "NaN") throw new Error("Invalid decimal input"); 
  return n;
}

// --- UI BINDING ---
document.getElementById("m3-go").addEventListener("click", () => {
  const out = document.getElementById("m3-out");
  try {
    const rawInput = document.getElementById("m3-val").value;
    const num = parseDecimalInput(rawInput);
    const bits = decimalToBits(num);
    
    // Call YOUR functions from binary-format.js
    const classification = classifyIeee(bits);
    const binaryHtml = renderIeeeBinary(bits);
    const hex = bitsToHex(bits);
    const decimal = bitsToDecimal(bits);

    out.innerHTML = `
      <div><strong>Classification:</strong> ${classification}</div>
      <div><strong>Binary (spaced):</strong> ${binaryHtml}</div>
      <div><strong>Hexadecimal:</strong> ${hex}</div>
      <div><strong>Decimal:</strong> ${decimal}</div>
    `;
  } catch (e) { 
    out.innerHTML = `<span class="err">${e.message}</span>`; 
  }
});

// Run once on load so the page isn't empty
document.getElementById("m3-go").click();