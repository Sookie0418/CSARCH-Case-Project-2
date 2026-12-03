/* ============================================================
 * Machine 3 — Section 3: Arithmetic Operations (GRS Method)
 * Depends on: binary-format.js, machine3.js
 * ============================================================ */
(function (global) {
  "use strict";

  /* ============================================================
   * SECTION 3.1: INPUT PARSING, UNPACKING & SPECIAL CASES
   * ============================================================ */

  // input parsing
  function parseOperandToBits(raw) {
    const s = String(raw ?? "").trim();
    if (!s) throw new Error("Please enter both Operand A and Operand B.");

    // Hex input: 0x... or 16-char hex string
    if (/^(0x)?[0-9a-fA-F]{16}$/.test(s)) {
      const cleanHex = s.replace(/^0x/i, "");
      const val = BigInt("0x" + cleanHex);
      return val.toString(2).padStart(64, "0");
    }

    // Otherwise parse as decimal / special value using machine3.js helpers
    const num = parseDecimalInput(s);
    return decimalToBits(num);
  }

  // unpack IEEE - sign - biased exp - significand
  function unpackIE64(bits) {
    const sign = bits[0] === "1" ? 1 : 0; // 1 = negative, 0 = positive
    const expBits = bits.slice(1, 12);
    const fracBits = bits.slice(12);
    const biasedExp = parseInt(expBits, 2);
    const frac = BigInt("0b" + fracBits);
    const kind = classifyIeee(bits);

    let exp = 0;
    let sig = 0n; // 53-bit significand

    if (kind === "Normal") {
      exp = biasedExp - 1023;
      sig = (1n << 52n) | frac;
    } else if (kind === "Subnormal") {
      exp = 1 - 1023; // -1022
      sig = frac;
    }

    return { bits, sign, biasedExp, exp, frac, sig, kind };
  }

  function packIE64(sign, exp, sig53) {
    const signBit = sign ? "1" : "0";

    if (sig53 === 0n) {
      return signBit + "0".repeat(63);
    }

    // Normalize sig53 if it has >= 54 bits or < 53 bits
    while (sig53 >= (1n << 53n)) {
      sig53 >>= 1n;
      exp += 1;
    }
    while (sig53 > 0n && sig53 < (1n << 52n) && exp > -1022) {
      sig53 <<= 1n;
      exp -= 1;
    }

    const biasedExp = exp + 1023;

    // Overflow -> Infinity
    if (biasedExp >= 2047) {
      return signBit + "1".repeat(11) + "0".repeat(52);
    }

    // Underflow into subnormal range
    if (biasedExp <= 0) {
      const shiftRight = 1 - biasedExp;
      if (shiftRight >= 53) {
        return signBit + "0".repeat(63);
      }
      const subFrac = sig53 >> BigInt(shiftRight);
      return signBit + "0".repeat(11) + subFrac.toString(2).padStart(52, "0");
    }

    const frac52 = sig53 & ((1n << 52n) - 1n);
    const exp11 = biasedExp.toString(2).padStart(11, "0");
    const fracStr = frac52.toString(2).padStart(52, "0");
    return signBit + exp11 + fracStr;
  }

  function handleSpecialArithmetic(op, a, b) {
    if (a.kind === "NaN" || b.kind === "NaN") {
      return {
        specialBits: "0111111111111000" + "0".repeat(48),
        reason: "Operand is NaN → result is NaN."
      };
    }

    const signBit = (s) => (s ? "1" : "0");
    const infBits = (s) => signBit(s) + "1".repeat(11) + "0".repeat(52);
    const zeroBits = (s) => signBit(s) + "0".repeat(63);

    if (op === "Add") {
      if (a.kind === "Infinity" && b.kind === "Infinity") {
        if (a.sign !== b.sign) {
          return {
            specialBits: "0111111111111000" + "0".repeat(48),
            reason: "(+∞) + (-∞) is indeterminate → NaN."
          };
        }
        return { specialBits: infBits(a.sign), reason: "Sum of matching infinities → Infinity." };
      }
      if (a.kind === "Infinity") return { specialBits: infBits(a.sign), reason: "Operand A is Infinity." };
      if (b.kind === "Infinity") return { specialBits: infBits(b.sign), reason: "Operand B is Infinity." };
      if (a.kind === "Zero" && b.kind === "Zero") {
        const resSign = (a.sign && b.sign) ? 1 : 0;
        return { specialBits: zeroBits(resSign), reason: "Zero + Zero → Zero." };
      }
      if (a.kind === "Zero") return { specialBits: b.bits, reason: "Operand A is Zero → return B." };
      if (b.kind === "Zero") return { specialBits: a.bits, reason: "Operand B is Zero → return A." };
    }

    if (op === "Multiply") {
      const prodSign = a.sign ^ b.sign;
      if ((a.kind === "Infinity" && b.kind === "Zero") || (a.kind === "Zero" && b.kind === "Infinity")) {
        return {
          specialBits: "0111111111111000" + "0".repeat(48),
          reason: "Infinity × Zero is indeterminate → NaN."
        };
      }
      if (a.kind === "Infinity" || b.kind === "Infinity") {
        return { specialBits: infBits(prodSign), reason: "Product with Infinity → Infinity." };
      }
      if (a.kind === "Zero" || b.kind === "Zero") {
        return { specialBits: zeroBits(prodSign), reason: "Product with Zero → Zero." };
      }
    }

    return null;
  }

  /* ============================================================
   * SECTION 3.2: GRS ROUNDING & ADDITION / MULTIPLICATION LOGIC
   * ============================================================ */

  function applyGrsRounding(sig53, g, r, s, steps) {
    const lsbIsOdd = (sig53 & 1n) === 1n;
    let roundUp = false;

    if (g === 1 && (r === 1 || s === 1)) {
      roundUp = true;
    } else if (g === 1 && r === 0 && s === 0 && lsbIsOdd) {
      roundUp = true;
    }

    steps.push(
      `GRS check: G=${g}, R=${r}, S=${s}, LSB=${lsbIsOdd ? 1 : 0} → ` +
      `${roundUp ? "Round UP (+1 ulp)" : "Truncate (no +1 ulp)"}`
    );

    if (roundUp) {
      sig53 += 1n;
    }
    return sig53;
  }

  function shiftRightWithGrs(sig, shiftAmount) {
    if (shiftAmount <= 0) {
      return { shifted: sig, g: 0, r: 0, s: 0 };
    }
    if (shiftAmount >= 56) {
      const s = sig > 0n ? 1 : 0;
      return { shifted: 0n, g: 0, r: 0, s };
    }

    const shifted = sig >> BigInt(shiftAmount);
    const g = Number((sig >> BigInt(shiftAmount - 1)) & 1n);
    const r = shiftAmount >= 2 ? Number((sig >> BigInt(shiftAmount - 2)) & 1n) : 0;

    let s = 0;
    if (shiftAmount > 2) {
      const mask = (1n << BigInt(shiftAmount - 2)) - 1n;
      s = (sig & mask) !== 0n ? 1 : 0;
    }

    return { shifted, g, r, s };
  }

  function grsAdd(a, b, steps) {
    let x = a;
    let y = b;
    if (x.exp < y.exp) {
      [x, y] = [y, x];
    }

    const diff = x.exp - y.exp;
    let exp = x.exp;
    const sigX = x.sig;
    const { shifted: sigY, g, r, s } = shiftRightWithGrs(y.sig, diff);

    steps.push(
      `Align exponents: larger E=${exp}, ΔE=${diff}. ` +
      `Shifted smaller sig to ${sigY.toString(2).padStart(53, "0")} with G=${g}, R=${r}, S=${s}.`
    );

    // 56-bit fixed-point word: [53 bits sig][G][R][S]
    const wordX = sigX << 3n;
    const wordY = (sigY << 3n) | BigInt((g << 2) | (r << 1) | s);

    let resSign = x.sign;
    let wordRes = 0n;

    if (x.sign === y.sign) {
      wordRes = wordX + wordY;
      steps.push(`Same sign (${x.sign ? "-" : "+"}): add significands.`);
    } else if (wordX >= wordY) {
      wordRes = wordX - wordY;
      resSign = x.sign;
      steps.push(`Opposite signs: |X| >= |Y|, subtract Y from X, sign = ${resSign ? "-" : "+"}.`);
    } else {
      wordRes = wordY - wordX;
      resSign = y.sign;
      steps.push(`Opposite signs: |Y| > |X|, subtract X from Y, sign = ${resSign ? "-" : "+"}.`);
    }

    if (wordRes === 0n) {
      steps.push("Result significand is zero → +0.");
      return "0".repeat(64);
    }

    // Carry-out overflow past 56-bit word
    while (wordRes >= (1n << 56n)) {
      const outBit = Number(wordRes & 1n);
      wordRes >>= 1n;
      const curG = Number((wordRes >> 2n) & 1n);
      const curR = Number((wordRes >> 1n) & 1n);
      const curS = Number(wordRes & 1n) | outBit;
      wordRes = (wordRes & ~7n) | BigInt((curG << 2) | (curR << 1) | curS);
      exp += 1;
      steps.push(`Carry-out overflow: shift right 1, E becomes ${exp}.`);
    }

    // Leading-zero normalization
    while (wordRes > 0n && wordRes < (1n << 55n) && exp > -1022) {
      wordRes <<= 1n;
      exp -= 1;
      steps.push(`Leading zero normalization: shift left 1, E becomes ${exp}.`);
    }

    let sig53 = wordRes >> 3n;
    const finalG = Number((wordRes >> 2n) & 1n);
    const finalR = Number((wordRes >> 1n) & 1n);
    const finalS = Number(wordRes & 1n);

    sig53 = applyGrsRounding(sig53, finalG, finalR, finalS, steps);
    if (sig53 >= (1n << 53n)) {
      sig53 >>= 1n;
      exp += 1;
      steps.push(`Rounding carry-out: shift right 1, E becomes ${exp}.`);
    }

    return packIE64(resSign, exp, sig53);
  }

  function grsMultiply(a, b, steps) {
    const resSign = a.sign ^ b.sign;
    let exp = a.exp + b.exp;
    steps.push(`Sign = ${resSign ? "-" : "+"}, unnormalized exponent E = ${a.exp} + ${b.exp} = ${exp}.`);

    let prod = a.sig * b.sig;
    steps.push(`106-bit product calculated (${prod.toString(2).length} bits).`);

    if (prod >= (1n << 105n)) {
      prod >>= 1n;
      exp += 1;
      steps.push(`Product >= 2.0 (bit 105 = 1): shift right by 1, E becomes ${exp}.`);
    }

    let sig53 = prod >> 52n;
    const g = Number((prod >> 51n) & 1n);
    const r = Number((prod >> 50n) & 1n);
    const stickyMask = (1n << 50n) - 1n;
    const s = (prod & stickyMask) !== 0n ? 1 : 0;

    sig53 = applyGrsRounding(sig53, g, r, s, steps);
    if (sig53 >= (1n << 53n)) {
      sig53 >>= 1n;
      exp += 1;
      steps.push(`Rounding carry-out: shift right 1, E becomes ${exp}.`);
    }

    return packIE64(resSign, exp, sig53);
  }

  /* ============================================================
   * SECTION 3.3: UI BINDING & STEP-BY-STEP OUTPUT RENDERER
   * ============================================================ */

  function bindArithmeticUi() {
    const btn = document.getElementById("arith-go");
    const out = document.getElementById("arith-out");
    if (!btn || !out) return;

    btn.addEventListener("click", () => {
      out.classList.remove("todo");

      try {
        const rawA = document.getElementById("arith-a").value;
        const rawB = document.getElementById("arith-b").value;
        const op = document.getElementById("arith-op").value;

        const bitsA = parseOperandToBits(rawA);
        const bitsB = parseOperandToBits(rawB);
        const a = unpackIE64(bitsA);
        const b = unpackIE64(bitsB);

        const steps = [];
        steps.push(`Operand A (${a.kind}): ${bitsToHex(a.bits)} | E=${a.exp}`);
        steps.push(`Operand B (${b.kind}): ${bitsToHex(b.bits)} | E=${b.exp}`);
        steps.push(`Operation: ${op}`);

        let resultBits;
        const special = handleSpecialArithmetic(op, a, b);
        if (special) {
          steps.push(`Special case: ${special.reason}`);
          resultBits = special.specialBits;
        } else if (op === "Add") {
          resultBits = grsAdd(a, b, steps);
        } else {
          resultBits = grsMultiply(a, b, steps);
        }

        const resClass = classifyIeee(resultBits);
        const resBinaryHtml = renderIeeeBinary(resultBits);
        const resHex = bitsToHex(resultBits);
        const resDecimal = bitsToDecimal(resultBits);

        out.innerHTML = `
          <div><strong>Classification:</strong> ${resClass}</div>
          <div><strong>Decimal:</strong> ${resDecimal}</div>
          <div><strong>Binary (spaced):</strong> ${resBinaryHtml}</div>
          <div><strong>Hexadecimal:</strong> ${resHex}</div>
          <div style="margin-top:.5rem;"><strong>Step-by-Step Trace:</strong></div>
          <ol style="margin:.25rem 0 0 1.25rem; padding:0;">
            ${steps.map((st) => `<li>${st}</li>`).join("")}
          </ol>
        `;
      } catch (err) {
        out.innerHTML = `<span class="err">${err.message}</span>`;
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindArithmeticUi);
  } else {
    bindArithmeticUi();
  }

  global.ArithmeticEngine = {
    parseOperandToBits,
    unpackIE64,
    packIE64,
    grsAdd,
    grsMultiply
  };
})(typeof window !== "undefined" ? window : globalThis);