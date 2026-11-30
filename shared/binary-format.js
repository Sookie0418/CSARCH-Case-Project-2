/* ============================================================
 * Shared binary formatting — "binary with proper spacing"
 * Used by every machine that emits a binary string.
 * ============================================================ */

/**
 * Format a bit string with proper IEEE-style spacing.
 * @param {string} bits  - raw bit string, e.g. "01000001010001100000000000000000"
 * @param {"fields"|"nibbles"|"labeled"} mode
 * @param {number|null} fieldSplit - for "fields" mode on non-IEEE strings:
 *        if provided, splits at index fieldSplit (e.g. 1 for sign+rest).
 * @returns {string}
 */
function formatBinarySpaced(bits, mode = "fields", fieldSplit = null) {
  if (mode === "fields") {
    if (fieldSplit !== null) {
      return bits.slice(0, fieldSplit) + " " + bits.slice(fieldSplit);
    }
    // Default: split sign / rest (works for any n-bit integer output)
    return bits[0] + " " + bits.slice(1);
  }
  if (mode === "nibbles") {
    const groups = [];
    for (let i = 0; i < bits.length; i += 4) groups.push(bits.slice(i, i + 4));
    return groups.join(" ");
  }
  if (mode === "labeled") {
    return bits;
  }
  throw new Error("Unknown spacing mode: " + mode);
}

/**
 * Render an IEEE-754 bit string with sign/exponent/mantissa colored spans.
 * @param {string} bits
 * @param {boolean} isSingle
 * @returns {string} HTML
 */
function renderIeeeBinary(bits, isSingle) {
  const expLen = isSingle ? 8 : 11;
  const s = bits[0];
  const e = bits.slice(1, 1 + expLen);
  const m = bits.slice(1 + expLen);
  return `<span class="sign">${s}</span> <span class="exp">${e}</span> <span class="mant">${m}</span>`;
}

/**
 * Convert a raw bit string to hex — placeholder stub you can flesh out.
 * Returns a clearly marked TODO so you don't forget.
 */
function bitsToHex(bits) {
  // TODO (later): pad to nibble boundary and build hex string.
  return "TODO_HEX";
}

/**
 * Convert a raw bit string to decimal — placeholder stub.
 * Returns a clearly marked TODO so you don't forget.
 */
function bitsToDecimal(bits, opts = {}) {
  // TODO (later): interpret per IEEE or integer rules.
  return "TODO_DECIMAL";
}