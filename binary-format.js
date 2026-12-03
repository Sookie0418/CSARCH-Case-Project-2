/* ============================================================
 * Shared binary formatting — "binary with proper spacing"
 * ============================================================ */

// Colorizes the 64-bit binary string (1 sign, 11 exp, 52 mantissa)
function renderIeeeBinary(bits) {
  return `<span class="sign">${bits[0]}</span> <span class="exp">${bits.slice(1, 12)}</span> <span class="mant">${bits.slice(12)}</span>`;
}

// Converts the 64-bit binary string to Hex
function bitsToHex(bits) {
  let hex = "";
  for (let i = 0; i < bits.length; i += 4) {
    hex += parseInt(bits.slice(i, i + 4), 2).toString(16).toUpperCase();
  }
  return "0x" + hex;
}

// Converts the 64-bit binary string to a standard Decimal number
function bitsToDecimal(bits) {
  const signBit = bits[0]; // Just grab the string '0' or '1' directly
  const exponent = parseInt(bits.slice(1, 12), 2);
  const mantissa = parseInt(bits.slice(12), 2);
  const bias = 1023;

  // Special cases
  if (exponent === 2047) {
    if (mantissa === 0) {
      return signBit === "1" ? "-Infinity" : "Infinity";
    }
    return "NaN";
  }
  
  // Subnormals and Zero
  if (exponent === 0) {
    if (mantissa === 0) return signBit === "1" ? "-0" : "0";
    const val = Math.pow(2, 1 - bias) * (mantissa / Math.pow(2, 52));
    return signBit === "1" ? -val : val;
  }
  
  // Normal numbers
  const val = Math.pow(2, exponent - bias) * (1 + mantissa / Math.pow(2, 52));
  return signBit === "1" ? -val : val;
}