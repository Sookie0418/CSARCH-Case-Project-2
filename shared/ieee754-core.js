/* ============================================================
 * IEEE 754 core: decimal -> raw bits, field split, classification.
 * Hex and decimal rendering are intentionally stubbed via
 * bitsToHex() / bitsToDecimal() in shared/binary-format.js so
 * you can plug them in later without touching call sites.
 * ============================================================ */

function decimalToBits(num, precision /* 32 or 64 */) {
  if (precision === 32) {
    const f = new Float32Array([num]);
    const u = new Uint32Array(f.buffer);
    return u[0].toString(2).padStart(32, "0");
  }
  if (precision === 64) {
    const f = new Float64Array([num]);
    const u = new BigUint64Array(f.buffer);
    return u[0].toString(2).padStart(64, "0");
  }
  throw new Error("Unsupported precision: " + precision);
}

function splitIeeeFields(bits) {
  const isSingle = bits.length === 32;
  const expLen = isSingle ? 8 : 11;
  return {
    sign: bits[0],
    exponent: bits.slice(1, 1 + expLen),
    mantissa: bits.slice(1 + expLen),
    isSingle,
  };
}

function classifyIeee(bits) {
  const { exponent, mantissa } = splitIeeeFields(bits);
  const allOnesExp = /^1+$/.test(exponent);
  const allZeroExp = /^0+$/.test(exponent);
  const zeroMant   = /^0+$/.test(mantissa);
  if (allOnesExp && zeroMant) return "Infinity";
  if (allOnesExp && !zeroMant) return "NaN";
  if (allZeroExp && zeroMant) return "Zero";
  if (allZeroExp) return "Subnormal";
  return "Normal";
}

function parseDecimalInput(raw) {
  const t = String(raw).trim();
  if (t === "NaN") return NaN;
  if (t === "Infinity" || t === "+Infinity") return Infinity;
  if (t === "-Infinity") return -Infinity;
  const n = Number(t);
  if (Number.isNaN(n) && t !== "NaN") throw new Error("Invalid decimal input: " + raw);
  return n;
}

/**
 * Full conversion entry point. Hex and decimal outputs route through
 * the stubs so filling them in later is a one-file change.
 */
function convertDecimalToIeee(rawInput, precision) {
  const num = parseDecimalInput(rawInput);
  const bits = decimalToBits(num, precision);
  const cls = classifyIeee(bits);
  const { sign, exponent, mantissa } = splitIeeeFields(bits);
  const bias = precision === 32 ? 127 : 1023;
  return {
    input: num,
    precision,
    classification: cls,
    sign, exponent, mantissa,
    bias,
    exponentValue: parseInt(exponent, 2),
    bits,
    binarySpaced: formatBinarySpaced(bits, "fields"),
    binaryHtml: renderIeeeBinary(bits, precision === 32),
    hex: bitsToHex(bits),          // TODO stub
    decimal: bitsToDecimal(bits, { ieee: true, precision }), // TODO stub
  };
}