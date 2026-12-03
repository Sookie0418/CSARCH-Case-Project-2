/* Machine 3 — Section 2: Demonstrate rounding methods
 * All arithmetic is exact: inputs are parsed into BigInt
 * numerator/denominator pairs, so the demonstration never
 * contains JavaScript floating-point error.
 *
 * Four target units are supported:
 *   significant bits    — keep N bits counted from the leading 1 (1–53)
 *   fraction bits       — keep N bits after the binary point (0–64)
 *   significant digits  — keep N digits counted from the leading digit (1–17)
 *   fraction digits     — keep N digits after the decimal point (0–30)
 *
 * The unit follows the input format by default:
 *   decimal input → significant digits, binary input → significant bits.
 *
 * Four IEEE 754 rounding methods are shown for every input:
 *   chopping      round toward zero (truncate)
 *   round-up      round toward +infinity
 *   round-down    round toward -infinity
 *   nearest-even  round to nearest, ties to even (uses G, R, S)
 */
(function (global) {
  "use strict";

  var MAX_FRACTION_BITS = 64;
  var MAX_FRACTION_DIGITS = 30;
  var MAX_SIGNIFICANT_BITS = 53;
  var MAX_SIGNIFICANT_DIGITS = 17;
  var MAX_INPUT_LENGTH = 400;
  var MAX_EXPONENT = 400;

  var METHOD_NAMES = {
    chop: "Chopping (toward zero)",
    up: "Round-up (toward +∞)",
    down: "Round-down (toward −∞)",
    nearest: "Round-to-nearest, ties-to-even"
  };

  /* BigInt helpers*/

  function pow2(n) {
    return 1n << BigInt(n);
  }

  function pow10(n) {
    return 10n ** BigInt(n);
  }

  function gcdBig(a, b) {
    if (a < 0n) a = -a;
    if (b < 0n) b = -b;
    while (b !== 0n) {
      var t = a % b;
      a = b;
      b = t;
    }
    return a;
  }

  /* Input parsing*/

  function parseInput(raw, format) {
    var original = String(raw == null ? "" : raw).trim();
    if (!original) throw new Error("Enter a number to round.");
    if (original.length > MAX_INPUT_LENGTH) {
      throw new Error("Input is too long (maximum " + MAX_INPUT_LENGTH + " characters).");
    }

    var compact = original.replace(/[\s_]/g, "");
    var lower = compact.toLowerCase();

    if (/^[+-]?(nan|inf(inity)?)$/.test(lower)) {
      var special = lower.indexOf("nan") !== -1
        ? "NaN"
        : (lower.charAt(0) === "-" ? "-Infinity" : "Infinity");
      return {
        special: special,
        sign: special === "-Infinity" ? -1 : 1,
        numerator: 0n,
        denominator: 1n,
        format: format === "binary" ? "binary" : "decimal",
        original: original
      };
    }

    return format === "binary"
      ? parseBinary(compact, original)
      : parseDecimal(compact, original);
  }

  function parseBinary(text, original) {
    var body = text;
    var sign = 1n;

    if (body.charAt(0) === "+" || body.charAt(0) === "-") {
      if (body.charAt(0) === "-") sign = -1n;
      body = body.slice(1);
    }
    if (/^0b/i.test(body)) body = body.slice(2);

    var match = /^([01]*)(?:\.([01]*))?$/.exec(body);
    if (!match) {
      throw new Error("Invalid binary input. Use only 0 and 1, e.g. 1100.011.");
    }

    var intPart = match[1] || "";
    var fracPart = match[2] || "";
    if (intPart === "" && fracPart === "") {
      throw new Error("Invalid binary input. Enter at least one binary digit.");
    }

    var digits = intPart + fracPart;
    var numerator = BigInt("0b" + (digits === "" ? "0" : digits));
    var denominator = pow2(fracPart.length);

    return finalizeParsed(sign, numerator, denominator, "binary", original);
  }

  function parseDecimal(text, original) {
    var match = /^([+-]?)(\d*)(?:\.(\d*))?(?:[eE]([+-]?\d+))?$/.exec(text);
    if (!match) {
      throw new Error("Invalid decimal input. Try 12.375, -0.1, or 1.25e-3.");
    }

    var sign = match[1] === "-" ? -1n : 1n;
    var intPart = match[2] || "";
    var fracPart = match[3] || "";
    if (intPart === "" && fracPart === "") {
      throw new Error("Invalid decimal input. Enter at least one digit.");
    }

    var exp = match[4] ? parseInt(match[4], 10) : 0;
    if (Math.abs(exp) > MAX_EXPONENT) {
      throw new Error("Exponent is too large (maximum ±" + MAX_EXPONENT + ").");
    }

    var numerator = BigInt((intPart + fracPart) || "0");
    var denominator = pow10(fracPart.length);

    if (exp > 0) numerator *= pow10(exp);
    else if (exp < 0) denominator *= pow10(-exp);

    return finalizeParsed(sign, numerator, denominator, "decimal", original);
  }

  function finalizeParsed(sign, numerator, denominator, format, original) {
    if (denominator <= 0n) throw new Error("Internal error: bad denominator.");

    var g = gcdBig(numerator, denominator);
    if (g > 1n) {
      numerator /= g;
      denominator /= g;
    }
    if (numerator === 0n) sign = 1n;

    return {
      special: null,
      sign: Number(sign), // -1 or 1
      numerator: numerator,
      denominator: denominator,
      format: format,
      original: original
    };
  }

  /* Core rounding — binary fraction bits*/

  function roundToFractionBits(parsed, n) {
    var N = Number(n);
    if (!Number.isInteger(N) || N < 0) {
      throw new Error("The target must be a whole number of fractional bits (0 or more).");
    }
    if (N > MAX_FRACTION_BITS) {
      throw new Error("Target bits must be between 0 and " + MAX_FRACTION_BITS + ".");
    }
    if (parsed.special) return makeSpecialResult(parsed, N, "bits");

    var sign = parsed.sign;
    var p = parsed.numerator;
    var q = parsed.denominator;
    var denom = pow2(N);

    var intPart = p / q;
    var rem0 = p % q;
    var scaled = rem0 * denom;
    var Q = scaled / q;
    var rem = scaled % q;
    var exact = rem === 0n;

    var grs = computeGrs(rem, q);
    var halfCmp = exact ? 0 : (rem * 2n === q ? 0 : rem * 2n > q ? 1 : -1);
    var keptMagnitude = intPart * denom + Q;
    var keptIsOdd = (keptMagnitude & 1n) === 1n;

    var base = { intPart: intPart, Q: Q };
    var bumped = addUlp(intPart, Q, N);

    var downAdded = sign < 0 && !exact;
    var upAdded = sign > 0 && !exact;
    var nearestAdded = !exact && (halfCmp > 0 || (halfCmp === 0 && keptIsOdd));

    var rawMethods = [
      { key: "chop", state: base, added: false },
      { key: "up", state: upAdded ? bumped : base, added: upAdded },
      { key: "down", state: downAdded ? bumped : base, added: downAdded },
      { key: "nearest", state: nearestAdded ? bumped : base, added: nearestAdded }
    ];

    var methods = rawMethods.map(function (m) {
      var built = buildBinaryValue(sign, m.state.intPart, m.state.Q, N);
      return {
        key: m.key,
        name: METHOD_NAMES[m.key],
        added: m.added,
        decision: bitsDecision(m.key, sign, exact, halfCmp, keptIsOdd),
        binary: built.binary,
        decimal: built.decimal,
        html: built.html
      };
    });

    var expansion = expansionForRational(sign, p, q, Math.max(N + 8, 24));

    return {
      unit: "bits",
      n: N,
      sign: sign,
      exact: exact,
      grs: grs,
      halfCmp: halfCmp,
      keptIsOdd: keptIsOdd,
      expansion: expansion,
      methods: methods,
      input: parsed,
      special: null
    };
  }

  function computeGrs(rem, q) {
    if (rem === 0n) return { g: 0, r: 0, s: false };

    var cur = rem * 2n;
    var g = cur >= q ? 1 : 0;
    if (g) cur -= q;

    var r = cur * 2n >= q ? 1 : 0;
    cur = cur * 2n;
    if (r) cur -= q;

    return { g: g, r: r, s: cur !== 0n };
  }

  function addUlp(intPart, Q, n) {
    if (n === 0) {
      return { intPart: intPart + 1n, Q: 0n };
    }
    var denom = pow2(n);
    var next = Q + 1n;
    if (next >= denom) {
      return { intPart: intPart + 1n, Q: next - denom };
    }
    return { intPart: intPart, Q: next };
  }

  function bitsDecision(key, sign, exact, halfCmp, keptIsOdd) {
    if (exact) {
      return "Exact — nothing is discarded, so every method gives the same value.";
    }
    switch (key) {
      case "chop":
        return "Toward zero: discard G, R and S.";
      case "up":
        return sign > 0
          ? "Toward +∞: positive and inexact → add 1 ulp."
          : "Toward +∞: negative → truncation is already toward +∞.";
      case "down":
        return sign < 0
          ? "Toward −∞: negative and inexact → add 1 ulp (more negative)."
          : "Toward −∞: positive → truncation is already toward −∞.";
      case "nearest":
        if (halfCmp < 0) return "Nearest: G = 0 (below half) → truncate.";
        if (halfCmp > 0) return "Nearest: G = 1 with R or S set (above half) → add 1 ulp.";
        return "Nearest: G = 1, R = 0, S = 0 (exact tie) → keep the last bit even; " +
          "kept LSB is " + (keptIsOdd ? "1 (odd) → add 1 ulp." : "0 (even) → stay.");
    }
    return "";
  }

  /* Core rounding — decimal fraction digits*/

  function roundToFractionDigits(parsed, d) {
    var D = Number(d);
    if (!Number.isInteger(D) || D < 0) {
      throw new Error("The target must be a whole number of fractional digits (0 or more).");
    }
    if (D > MAX_FRACTION_DIGITS) {
      throw new Error("Target digits must be between 0 and " + MAX_FRACTION_DIGITS + ".");
    }
    if (parsed.special) return makeSpecialResult(parsed, D, "digits");

    var sign = parsed.sign;
    var p = parsed.numerator;
    var q = parsed.denominator;
    var scale = pow10(D);

    var scaled = p * scale;
    var Q = scaled / q;
    var rem = scaled % q;
    var exact = rem === 0n;

    var halfCmp = exact ? 0 : (rem * 2n === q ? 0 : rem * 2n > q ? 1 : -1);
    var keptIsOdd = (Q & 1n) === 1n;
    var firstDropped = exact ? 0 : Number((rem * 10n) / q);
    var restNonZero = exact ? false : ((rem * 10n) % q) !== 0n;

    var downAdded = sign < 0 && !exact;
    var upAdded = sign > 0 && !exact;
    var nearestAdded = !exact && (halfCmp > 0 || (halfCmp === 0 && keptIsOdd));

    var rawMethods = [
      { key: "chop", state: Q, added: false },
      { key: "up", state: upAdded ? Q + 1n : Q, added: upAdded },
      { key: "down", state: downAdded ? Q + 1n : Q, added: downAdded },
      { key: "nearest", state: nearestAdded ? Q + 1n : Q, added: nearestAdded }
    ];

    var methods = rawMethods.map(function (m) {
      var built = buildDecimalValue(sign, m.state, D);
      return {
        key: m.key,
        name: METHOD_NAMES[m.key],
        added: m.added,
        decision: digitsDecision(m.key, sign, exact, halfCmp, keptIsOdd),
        decimal: built.decimal,
        binary: built.binary,
        binaryHtml: built.binaryHtml
      };
    });

    return {
      unit: "digits",
      n: D,
      sign: sign,
      exact: exact,
      halfCmp: halfCmp,
      keptIsOdd: keptIsOdd,
      firstDropped: firstDropped,
      restNonZero: restNonZero,
      methods: methods,
      input: parsed,
      exactDecimal: rationalToDecimalString(sign, p, q, 100),
      special: null
    };
  }

  function digitsDecision(key, sign, exact, halfCmp, keptIsOdd) {
    if (exact) {
      return "Exact — nothing is discarded, so every method gives the same value.";
    }
    switch (key) {
      case "chop":
        return "Toward zero: discard the remaining decimal digits.";
      case "up":
        return sign > 0
          ? "Toward +∞: positive and inexact → add 1 ulp (10^−n)."
          : "Toward +∞: negative → truncation is already toward +∞.";
      case "down":
        return sign < 0
          ? "Toward −∞: negative and inexact → add 1 ulp (10^−n, more negative)."
          : "Toward −∞: positive → truncation is already toward −∞.";
      case "nearest":
        if (halfCmp < 0) return "Nearest: discarded part is below half an ulp → truncate.";
        if (halfCmp > 0) return "Nearest: discarded part is above half an ulp → add 1 ulp.";
        return "Nearest: exact tie (half an ulp) → keep the last digit even; " +
          "last kept digit is " + (keptIsOdd ? "odd → add 1 ulp." : "even → stay.");
    }
    return "";
  }

  /* Core rounding — significant bits / significant digits*/

  function compareToPowerOfTwo(p, q, e) {
    if (e >= 0) {
      var rhs = q << BigInt(e);
      return p < rhs ? -1 : p > rhs ? 1 : 0;
    }
    var lhs = p << BigInt(-e);
    return lhs < q ? -1 : lhs > q ? 1 : 0;
  }

  function binaryExponent(p, q) {
    var est = p.toString(2).length - q.toString(2).length;
    while (compareToPowerOfTwo(p, q, est) < 0) est--;
    while (compareToPowerOfTwo(p, q, est + 1) >= 0) est++;
    return est;
  }

  function compareToPowerOfTen(p, q, e) {
    if (e >= 0) {
      var rhs = q * pow10(e);
      return p < rhs ? -1 : p > rhs ? 1 : 0;
    }
    var lhs = p * pow10(-e);
    return lhs < q ? -1 : lhs > q ? 1 : 0;
  }

  function decimalExponent(p, q) {
    var est = p.toString().length - q.toString().length;
    while (compareToPowerOfTen(p, q, est) < 0) est--;
    while (compareToPowerOfTen(p, q, est + 1) >= 0) est++;
    return est;
  }

  function roundToSignificantBits(parsed, n) {
    var N = Number(n);
    if (!Number.isInteger(N) || N < 1) {
      throw new Error("The target must be a whole number of significant bits (1 or more).");
    }
    if (N > MAX_SIGNIFICANT_BITS) {
      throw new Error("Target significant bits must be between 1 and " + MAX_SIGNIFICANT_BITS + ".");
    }
    if (parsed.special) return makeSpecialResult(parsed, N, "sigbits");

    var sign = parsed.sign;
    var p = parsed.numerator;
    var q = parsed.denominator;

    // The value lies in [2^e, 2^(e+1)); one unit in the last place is 2^shift.
    var e = 0;
    var shift = 0;
    var xNum = 0n;
    var xDen = 1n;

    if (p !== 0n) {
      e = binaryExponent(p, q);
      shift = e - N + 1;
      if (shift >= 0) {
        xNum = p;
        xDen = q << BigInt(shift);
      } else {
        xNum = p << BigInt(-shift);
        xDen = q;
      }
    }

    var floor = xNum / xDen;
    var rem = xNum % xDen;
    var exact = rem === 0n;
    var grs = computeGrs(rem, xDen);
    var halfCmp = exact ? 0 : (rem * 2n === xDen ? 0 : rem * 2n > xDen ? 1 : -1);
    var keptIsOdd = (floor & 1n) === 1n;

    var downAdded = sign < 0 && !exact;
    var upAdded = sign > 0 && !exact;
    var nearestAdded = !exact && (halfCmp > 0 || (halfCmp === 0 && keptIsOdd));

    var base = { chosen: floor, added: false };
    var bumped = { chosen: floor + 1n, added: true };

    var rawMethods = [
      { key: "chop", state: base },
      { key: "up", state: upAdded ? bumped : base },
      { key: "down", state: downAdded ? bumped : base },
      { key: "nearest", state: nearestAdded ? bumped : base }
    ];

    var methods = rawMethods.map(function (m) {
      var built = buildSignificantBinaryValue(sign, m.state.chosen, shift);
      return {
        key: m.key,
        name: METHOD_NAMES[m.key],
        added: m.state.added,
        decision: sigBitsDecision(m.key, N, sign, exact, halfCmp, keptIsOdd, shift),
        binary: built.binary,
        decimal: built.decimal,
        html: built.html
      };
    });

    return {
      unit: "sigbits",
      n: N,
      sign: sign,
      exact: exact,
      grs: grs,
      halfCmp: halfCmp,
      keptIsOdd: keptIsOdd,
      exponent: e,
      shift: shift,
      significand: floor,
      methods: methods,
      input: parsed,
      special: null
    };
  }

  function sigBitsDecision(key, n, sign, exact, halfCmp, keptIsOdd, shift) {
    if (exact) {
      return "Exact — the value already fits in " + n +
        " significant bit" + (n === 1 ? "" : "s") + ".";
    }
    var ulp = "2^" + shift;
    switch (key) {
      case "chop":
        return "Toward zero: discard the bits after the " + n + "-bit significand.";
      case "up":
        return sign > 0
          ? "Toward +∞: positive and inexact → add 1 ulp (" + ulp + ")."
          : "Toward +∞: negative → truncation is already toward +∞.";
      case "down":
        return sign < 0
          ? "Toward −∞: negative and inexact → add 1 ulp (" + ulp + ", more negative)."
          : "Toward −∞: positive → truncation is already toward −∞.";
      case "nearest":
        if (halfCmp < 0) return "Nearest: G = 0 (below half) → truncate.";
        if (halfCmp > 0) return "Nearest: G = 1 with R or S set (above half) → add 1 ulp.";
        return "Nearest: G = 1, R = 0, S = 0 (exact tie) → keep the last bit even; " +
          "kept LSB is " + (keptIsOdd ? "1 (odd) → add 1 ulp." : "0 (even) → stay.");
    }
    return "";
  }

  function roundToSignificantDigits(parsed, n) {
    var N = Number(n);
    if (!Number.isInteger(N) || N < 1) {
      throw new Error("The target must be a whole number of significant digits (1 or more).");
    }
    if (N > MAX_SIGNIFICANT_DIGITS) {
      throw new Error("Target significant digits must be between 1 and " + MAX_SIGNIFICANT_DIGITS + ".");
    }
    if (parsed.special) return makeSpecialResult(parsed, N, "sigdigits");

    var sign = parsed.sign;
    var p = parsed.numerator;
    var q = parsed.denominator;

    // The value lies in [10^d, 10^(d+1)); one unit in the last place is 10^shift.
    var d = 0;
    var shift = 0;
    var xNum = 0n;
    var xDen = 1n;

    if (p !== 0n) {
      d = decimalExponent(p, q);
      shift = d - N + 1;
      if (shift >= 0) {
        xNum = p;
        xDen = q * pow10(shift);
      } else {
        xNum = p * pow10(-shift);
        xDen = q;
      }
    }

    var floor = xNum / xDen;
    var rem = xNum % xDen;
    var exact = rem === 0n;
    var halfCmp = exact ? 0 : (rem * 2n === xDen ? 0 : rem * 2n > xDen ? 1 : -1);
    var keptIsOdd = (floor & 1n) === 1n;
    var firstDropped = exact ? 0 : Number((rem * 10n) / xDen);
    var restNonZero = exact ? false : ((rem * 10n) % xDen) !== 0n;

    var downAdded = sign < 0 && !exact;
    var upAdded = sign > 0 && !exact;
    var nearestAdded = !exact && (halfCmp > 0 || (halfCmp === 0 && keptIsOdd));

    var base = { chosen: floor, added: false };
    var bumped = { chosen: floor + 1n, added: true };

    var rawMethods = [
      { key: "chop", state: base },
      { key: "up", state: upAdded ? bumped : base },
      { key: "down", state: downAdded ? bumped : base },
      { key: "nearest", state: nearestAdded ? bumped : base }
    ];

    var methods = rawMethods.map(function (m) {
      var built = buildSignificantDecimalValue(sign, m.state.chosen, shift);
      return {
        key: m.key,
        name: METHOD_NAMES[m.key],
        added: m.state.added,
        decision: sigDigitsDecision(m.key, N, sign, exact, halfCmp, keptIsOdd, shift),
        decimal: built.decimal,
        binary: built.binary,
        binaryHtml: built.binaryHtml
      };
    });

    return {
      unit: "sigdigits",
      n: N,
      sign: sign,
      exact: exact,
      halfCmp: halfCmp,
      keptIsOdd: keptIsOdd,
      exponent: d,
      shift: shift,
      significand: floor,
      firstDropped: firstDropped,
      restNonZero: restNonZero,
      methods: methods,
      input: parsed,
      special: null
    };
  }

  function sigDigitsDecision(key, n, sign, exact, halfCmp, keptIsOdd, shift) {
    if (exact) {
      return "Exact — the value already fits in " + n +
        " significant digit" + (n === 1 ? "" : "s") + ".";
    }
    var ulp = "10^" + shift;
    switch (key) {
      case "chop":
        return "Toward zero: discard the digits after the " + n + "-digit significand.";
      case "up":
        return sign > 0
          ? "Toward +∞: positive and inexact → add 1 ulp (" + ulp + ")."
          : "Toward +∞: negative → truncation is already toward +∞.";
      case "down":
        return sign < 0
          ? "Toward −∞: negative and inexact → add 1 ulp (" + ulp + ", more negative)."
          : "Toward −∞: positive → truncation is already toward −∞.";
      case "nearest":
        if (halfCmp < 0) return "Nearest: discarded part is below half an ulp → truncate.";
        if (halfCmp > 0) return "Nearest: discarded part is above half an ulp → add 1 ulp.";
        return "Nearest: exact tie (half an ulp) → keep the last digit even; " +
          "last kept digit is " + (keptIsOdd ? "odd → add 1 ulp." : "even → stay.");
    }
    return "";
  }

  /* Result formatting*/

  function buildBinaryValue(sign, intPart, Q, n) {
    var denom = pow2(n);
    var ip = intPart;
    var fq = Q;

    if (n > 0 && fq >= denom) {
      ip += fq / denom;
      fq %= denom;
    }

    var intStr = ip.toString(2);
    var fracStr = n > 0 ? fq.toString(2).padStart(n, "0") : "";
    var isZero = ip === 0n && fq === 0n;
    var neg = sign < 0 && !isZero;
    var binary = (neg ? "-" : "") + intStr + (n > 0 ? "." + fracStr : "");

    return {
      intPart: ip,
      Q: fq,
      intStr: intStr,
      fracStr: fracStr,
      isZero: isZero,
      neg: neg,
      binary: binary,
      decimal: dyadicToDecimal(sign, ip, fq, n),
      html: resultBinaryHtml(neg ? -1 : 1, intStr, fracStr)
    };
  }

  function dyadicToDecimal(sign, intPart, Q, n) {
    var denom = pow2(n);
    var M = intPart * denom + Q;
    if (M === 0n) return "0";

    // M / 2^n = (M * 5^n) / 10^n, an exact terminating decimal.
    var scaled = M * (5n ** BigInt(n));
    var s = scaled.toString();

    if (n > 0) {
      s = s.padStart(n + 1, "0");
      var cut = s.length - n;
      var intStr = s.slice(0, cut);
      var fracStr = s.slice(cut).replace(/0+$/, "");
      s = fracStr ? intStr + "." + fracStr : intStr;
    }

    return (sign < 0 ? "-" : "") + s;
  }

  function buildDecimalValue(sign, Q, d) {
    var isZero = Q === 0n;
    var neg = sign < 0 && !isZero;
    var decimal = scaledDecimalString(sign, Q, d);
    var approx = rationalToBinaryApprox(isZero ? 0n : Q, pow10(d), 24);

    var binary = (neg ? "-" : "") + approx.intStr +
      (approx.fracStr ? "." + approx.fracStr : "") +
      (approx.more ? "…" : "");

    return {
      Q: Q,
      isZero: isZero,
      neg: neg,
      decimal: decimal,
      binary: binary,
      binaryHtml: approxBinaryHtml(neg, approx)
    };
  }

  function buildSignificantBinaryValue(sign, chosen, shift) {
    if (chosen === 0n) {
      return { binary: "0", decimal: "0", html: resultBinaryHtml(1, "0", "") };
    }
    if (shift >= 0) {
      var M = chosen << BigInt(shift);
      var intStr = M.toString(2);
      var neg = sign < 0;
      return {
        binary: (neg ? "-" : "") + intStr,
        decimal: (neg ? "-" : "") + M.toString(),
        html: resultBinaryHtml(neg ? -1 : 1, intStr, "")
      };
    }
    var m = -shift;
    var intPart = chosen >> BigInt(m);
    var Q = chosen & ((1n << BigInt(m)) - 1n);
    return buildBinaryValue(sign, intPart, Q, m);
  }

  function buildSignificantDecimalValue(sign, chosen, shift) {
    if (chosen === 0n) {
      return { decimal: "0", binary: "0", binaryHtml: resultBinaryHtml(1, "0", "") };
    }
    var neg = sign < 0;
    if (shift >= 0) {
      var M = chosen * pow10(shift);
      var intStr = M.toString(2);
      return {
        decimal: (neg ? "-" : "") + M.toString(),
        binary: (neg ? "-" : "") + intStr,
        binaryHtml: resultBinaryHtml(neg ? -1 : 1, intStr, "")
      };
    }
    var m = -shift;
    var approx = rationalToBinaryApprox(chosen, pow10(m), 24);
    return {
      decimal: scaledDecimalString(sign, chosen, m),
      binary: (neg ? "-" : "") + approx.intStr +
        (approx.fracStr ? "." + approx.fracStr : "") +
        (approx.more ? "…" : ""),
      binaryHtml: approxBinaryHtml(neg, approx)
    };
  }

  function scaledDecimalString(sign, Q, d) {
    if (Q === 0n) return "0";

    var s = Q.toString();
    if (d > 0) {
      s = s.padStart(d + 1, "0");
      var cut = s.length - d;
      var intStr = s.slice(0, cut);
      var fracStr = s.slice(cut).replace(/0+$/, "");
      s = fracStr ? intStr + "." + fracStr : intStr;
    }

    return (sign < 0 ? "-" : "") + s;
  }

  function expansionForRational(sign, p, q, maxFracBits) {
    if (p === 0n) {
      return { sign: 1, intStr: "0", fracStr: "", exact: true, more: false };
    }

    var intPart = p / q;
    var rem = p % q;
    var frac = "";
    var exact = rem === 0n;

    while (!exact && frac.length < maxFracBits) {
      rem *= 2n;
      frac += (rem / q).toString();
      rem %= q;
      exact = rem === 0n;
    }

    return {
      sign: sign < 0 ? -1 : 1,
      intStr: intPart.toString(2),
      fracStr: frac,
      exact: exact,
      more: !exact
    };
  }

  function rationalToBinaryApprox(p, q, maxFracBits) {
    if (p === 0n) return { intStr: "0", fracStr: "", exact: true, more: false };

    var intPart = p / q;
    var rem = p % q;
    var frac = "";
    var exact = rem === 0n;

    while (!exact && frac.length < maxFracBits) {
      rem *= 2n;
      frac += (rem / q).toString();
      rem %= q;
      exact = rem === 0n;
    }

    return { intStr: intPart.toString(2), fracStr: frac, exact: exact, more: !exact };
  }

  function rationalToDecimalString(sign, p, q, maxDigits) {
    if (p === 0n) return "0";

    var intPart = p / q;
    var rem = p % q;
    var frac = "";
    var exact = rem === 0n;

    while (!exact && frac.length < maxDigits) {
      rem *= 10n;
      frac += (rem / q).toString();
      rem %= q;
      exact = rem === 0n;
    }

    var s = intPart.toString();
    if (frac) s += "." + frac;
    if (!exact) s += "…";
    return (sign < 0 ? "-" : "") + s;
  }

  /* ------------------------------------------------------------------ */
  /* HTML rendering helpers                                             */
  /* ------------------------------------------------------------------ */

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function groupBits(bits, fromRight) {
    if (!bits) return "";
    var groups = [];
    if (fromRight) {
      for (var end = bits.length; end > 0; end -= 4) {
        groups.unshift(bits.slice(Math.max(0, end - 4), end));
      }
    } else {
      for (var i = 0; i < bits.length; i += 4) {
        groups.push(bits.slice(i, i + 4));
      }
    }
    return groups.join(" ");
  }

  function resultBinaryHtml(sign, intStr, fracStr) {
    var html = "";
    if (sign < 0) html += '<span class="sign">-</span> ';
    html += groupBits(intStr, true);
    if (fracStr) {
      html += ' <span class="point">.</span> ' + groupBits(fracStr, false);
    }
    return html;
  }

  function approxBinaryHtml(sign, approx) {
    var html = "";
    if (sign < 0) html += '<span class="sign">-</span> ';
    html += groupBits(approx.intStr, true);
    if (approx.fracStr) {
      html += ' <span class="point">.</span> ' +
        '<span class="approx-bits">' + groupBits(approx.fracStr, false) + "</span>";
    }
    if (approx.more) html += ' <span class="ellipsis">…</span>';
    return html;
  }

  function renderExpansion(exp, n) {
    var frac = exp.fracStr;
    if (frac.length < n) frac = frac.padEnd(n, "0");

    var kept = frac.slice(0, n);
    var dropped = frac.slice(n);

    var html = "";
    if (exp.sign < 0) html += '<span class="sign">-</span> ';
    html += groupBits(exp.intStr, true);

    var fracHtml = "";
    if (kept) fracHtml += '<span class="kept">' + groupBits(kept, false) + "</span>";
    if (dropped) {
      if (fracHtml) fracHtml += " ";
      fracHtml += '<span class="dropped">' + groupBits(dropped, false) + "</span>";
    }
    if (fracHtml) html += ' <span class="point">.</span> ' + fracHtml;
    if (exp.more) html += ' <span class="ellipsis">…</span>';

    return html;
  }

  function renderResult(result) {
    if (result.special) return renderSpecial(result);
    if (result.unit === "bits") return renderBits(result);
    if (result.unit === "digits") return renderDigits(result);
    if (result.unit === "sigbits") return renderSigBits(result);
    return renderSigDigits(result);
  }

  function renderSpecial(result) {
    var rows = result.methods.map(function (m) {
      return '<tr class="' + m.key + '">' +
        '<td class="method"><strong>' + m.name + "</strong></td>" +
        '<td class="decision">' + m.decision + "</td>" +
        '<td class="binary">' + escapeHtml(m.binary) + "</td>" +
        '<td class="decimal">' + escapeHtml(m.decimal) + "</td>" +
        "</tr>";
    }).join("");

    return '<div class="round-meta">' +
      '<div class="label">Input</div><div class="value">' +
        escapeHtml(result.input.original) + "</div>" +
      '<div class="label">Classification</div><div class="value">' +
        escapeHtml(result.special) + "</div>" +
      "</div>" +
      '<p class="round-note">IEEE 754 special values are not rounded; every method returns the same special value.</p>' +
      '<div class="table-wrap"><table class="round-table">' +
        "<thead><tr><th>Method</th><th>Decision</th><th>Binary</th><th>Decimal</th></tr></thead>" +
        "<tbody>" + rows + "</tbody></table></div>";
  }

  function renderBits(result) {
    var n = result.n;
    var target = n === 0
      ? "0 fractional bits (round to an integer)"
      : (n === 1 ? "1 fractional bit" : n + " fractional bits");
    var ulp = n === 0 ? "1" : "2<sup>−" + n + "</sup>";
    var discarded = result.exact
      ? '<span class="ok">exact — no bits discarded</span>'
      : "G = " + result.grs.g + ", R = " + result.grs.r + ", S = " + (result.grs.s ? 1 : 0);

    var rows = result.methods.map(function (m) {
      return '<tr class="' + m.key + '">' +
        '<td class="method"><strong>' + m.name + "</strong>" +
          (m.added
            ? '<span class="badge">+1 ulp</span>'
            : '<span class="badge zero">no change</span>') +
        "</td>" +
        '<td class="decision">' + m.decision + "</td>" +
        '<td class="binary">' + m.html + "</td>" +
        '<td class="decimal">' + escapeHtml(m.decimal) + "</td>" +
        "</tr>";
    }).join("");

    return '<div class="round-meta">' +
      '<div class="label">Input</div><div class="value">' +
        escapeHtml(result.input.original) +
        ' <span class="muted">(' + result.input.format + ")</span></div>" +
      '<div class="label">Binary</div><div class="value">' +
        renderExpansion(result.expansion, n) + "</div>" +
      '<div class="label">Target</div><div class="value">keep ' + target +
        ' <span class="muted">(ulp = ' + ulp + ")</span></div>" +
      '<div class="label">Discarded</div><div class="value">' + discarded + "</div>" +
      "</div>" +
      '<div class="table-wrap"><table class="round-table">' +
        "<thead><tr><th>Method</th><th>Decision</th><th>Binary</th><th>Decimal</th></tr></thead>" +
        "<tbody>" + rows + "</tbody></table></div>" +
      '<p class="round-note">Kept bits are <span class="kept">green</span>; discarded bits are ' +
        '<span class="dropped">orange</span>. Chopping truncates toward zero, round-up is toward +∞, ' +
        "round-down is toward −∞, and nearest uses GRS with ties to even.</p>";
  }

  function renderDigits(result) {
    var n = result.n;
    var target = n === 0
      ? "0 fractional digits (round to an integer)"
      : (n === 1 ? "1 fractional digit" : n + " fractional digits");
    var ulp = n === 0 ? "1" : "10<sup>−" + n + "</sup>";
    var discarded = result.exact
      ? '<span class="ok">exact — no digits discarded</span>'
      : "first dropped digit = " + result.firstDropped +
        (result.restNonZero ? ", with more non-zero digits after it" : ", nothing after it");

    var rows = result.methods.map(function (m) {
      return '<tr class="' + m.key + '">' +
        '<td class="method"><strong>' + m.name + "</strong>" +
          (m.added
            ? '<span class="badge">+1 ulp</span>'
            : '<span class="badge zero">no change</span>') +
        "</td>" +
        '<td class="decision">' + m.decision + "</td>" +
        '<td class="decimal">' + escapeHtml(m.decimal) + "</td>" +
        '<td class="binary approx">' + m.binaryHtml + "</td>" +
        "</tr>";
    }).join("");

    return '<div class="round-meta">' +
      '<div class="label">Input</div><div class="value">' +
        escapeHtml(result.input.original) +
        ' <span class="muted">(' + result.input.format + ")</span></div>" +
      '<div class="label">Exact value</div><div class="value">' +
        escapeHtml(result.exactDecimal) + "</div>" +
      '<div class="label">Target</div><div class="value">keep ' + target +
        ' <span class="muted">(ulp = ' + ulp + ")</span></div>" +
      '<div class="label">Discarded</div><div class="value">' + discarded + "</div>" +
      "</div>" +
      '<div class="table-wrap"><table class="round-table">' +
        "<thead><tr><th>Method</th><th>Decision</th><th>Decimal</th><th>Binary (approx.)</th></tr></thead>" +
        "<tbody>" + rows + "</tbody></table></div>" +
      '<p class="round-note">Decimal-digit rounding is shown for completeness. The binary column is an ' +
        "approximation, because many decimal fractions repeat in binary.</p>";
  }

  function renderSigBits(result) {
    var n = result.n;
    var target = n === 1 ? "1 significant bit" : n + " significant bits";
    var ulp = result.shift === 0 ? "1" : "2<sup>" + result.shift + "</sup>";
    var discarded = result.exact
      ? '<span class="ok">exact — no bits discarded</span>'
      : "G = " + result.grs.g + ", R = " + result.grs.r + ", S = " + (result.grs.s ? 1 : 0);

    var sigBits = result.significand.toString(2);
    var normalized = result.significand === 0n
      ? "0"
      : "1" + (sigBits.length > 1 ? "." + sigBits.slice(1) : "") +
        " × 2<sup>" + result.exponent + "</sup>";

    var rows = result.methods.map(function (m) {
      return '<tr class="' + m.key + '">' +
        '<td class="method"><strong>' + m.name + "</strong>" +
          (m.added
            ? '<span class="badge">+1 ulp</span>'
            : '<span class="badge zero">no change</span>') +
        "</td>" +
        '<td class="decision">' + m.decision + "</td>" +
        '<td class="binary">' + m.html + "</td>" +
        '<td class="decimal">' + escapeHtml(m.decimal) + "</td>" +
        "</tr>";
    }).join("");

    return '<div class="round-meta">' +
      '<div class="label">Input</div><div class="value">' +
        escapeHtml(result.input.original) +
        ' <span class="muted">(' + result.input.format + ")</span></div>" +
      '<div class="label">Target</div><div class="value">keep ' + target +
        ' <span class="muted">(ulp = ' + ulp + ")</span></div>" +
      '<div class="label">Truncated significand</div><div class="value">' + normalized +
        ' <span class="muted">— kept bits ' + sigBits + "</span></div>" +
      '<div class="label">Discarded</div><div class="value">' + discarded + "</div>" +
      "</div>" +
      '<div class="table-wrap"><table class="round-table">' +
        "<thead><tr><th>Method</th><th>Decision</th><th>Binary</th><th>Decimal</th></tr></thead>" +
        "<tbody>" + rows + "</tbody></table></div>" +
      '<p class="round-note">Significant-bit rounding keeps ' + n +
        " bits counted from the leading 1 of the significand (floating-point precision). " +
        "Chopping truncates toward zero, round-up is toward +∞, round-down is toward −∞, " +
        "and nearest uses GRS with ties to even.</p>";
  }

  function renderSigDigits(result) {
    var n = result.n;
    var target = n === 1 ? "1 significant digit" : n + " significant digits";
    var ulp = result.shift === 0 ? "1" : "10<sup>" + result.shift + "</sup>";
    var discarded = result.exact
      ? '<span class="ok">exact — no digits discarded</span>'
      : "first dropped digit = " + result.firstDropped +
        (result.restNonZero ? ", with more non-zero digits after it" : ", nothing after it");

    var sig = result.significand.toString();
    var normalized = result.significand === 0n
      ? "0"
      : sig.charAt(0) + (sig.length > 1 ? "." + sig.slice(1) : "") +
        " × 10<sup>" + result.exponent + "</sup>";

    var rows = result.methods.map(function (m) {
      return '<tr class="' + m.key + '">' +
        '<td class="method"><strong>' + m.name + "</strong>" +
          (m.added
            ? '<span class="badge">+1 ulp</span>'
            : '<span class="badge zero">no change</span>') +
        "</td>" +
        '<td class="decision">' + m.decision + "</td>" +
        '<td class="decimal">' + escapeHtml(m.decimal) + "</td>" +
        '<td class="binary approx">' + m.binaryHtml + "</td>" +
        "</tr>";
    }).join("");

    return '<div class="round-meta">' +
      '<div class="label">Input</div><div class="value">' +
        escapeHtml(result.input.original) +
        ' <span class="muted">(' + result.input.format + ")</span></div>" +
      '<div class="label">Target</div><div class="value">keep ' + target +
        ' <span class="muted">(ulp = ' + ulp + ")</span></div>" +
      '<div class="label">Truncated significand</div><div class="value">' + normalized +
        ' <span class="muted">— kept digits ' + sig + "</span></div>" +
      '<div class="label">Discarded</div><div class="value">' + discarded + "</div>" +
      "</div>" +
      '<div class="table-wrap"><table class="round-table">' +
        "<thead><tr><th>Method</th><th>Decision</th><th>Decimal</th><th>Binary (approx.)</th></tr></thead>" +
        "<tbody>" + rows + "</tbody></table></div>" +
      '<p class="round-note">Significant-digit rounding keeps ' + n +
        " digits counted from the leading digit of the significand (decimal floating-point precision). " +
        "The binary column is an approximation, because many decimal fractions repeat in binary.</p>";
  }

  function makeSpecialResult(parsed, n, unit) {
    var methods = ["chop", "up", "down", "nearest"].map(function (key) {
      return {
        key: key,
        name: METHOD_NAMES[key],
        added: false,
        decision: "IEEE 754 special value — rounding does not change it.",
        binary: parsed.special,
        decimal: parsed.special
      };
    });

    return {
      unit: unit,
      n: n,
      special: parsed.special,
      methods: methods,
      input: parsed
    };
  }
 
  /* UI binding */

  function bindUi() {
    var valueInput = document.getElementById("round-val");
    var formatSelect = document.getElementById("round-format");
    var precisionInput = document.getElementById("round-bits");
    var unitSelect = document.getElementById("round-unit");
    var button = document.getElementById("round-go");
    var out = document.getElementById("round-out");

    if (!valueInput || !button || !out) return;

    var UNIT_CONFIG = {
      sigbits: {
        label: "Target (bits)",
        min: 1,
        max: MAX_SIGNIFICANT_BITS,
        title: "Significant bits to keep (1–" + MAX_SIGNIFICANT_BITS + ")"
      },
      bits: {
        label: "Target (bits)",
        min: 0,
        max: MAX_FRACTION_BITS,
        title: "Fractional bits to keep (0–" + MAX_FRACTION_BITS + ")"
      },
      sigdigits: {
        label: "Target (digits)",
        min: 1,
        max: MAX_SIGNIFICANT_DIGITS,
        title: "Significant digits to keep (1–" + MAX_SIGNIFICANT_DIGITS + ")"
      },
      digits: {
        label: "Target (digits)",
        min: 0,
        max: MAX_FRACTION_DIGITS,
        title: "Fractional digits to keep (0–" + MAX_FRACTION_DIGITS + ")"
      }
    };

    function unitValue() {
      var value = unitSelect ? unitSelect.value : "sigbits";
      return UNIT_CONFIG[value] ? value : "sigbits";
    }

    function syncUnitUi() {
      var unit = unitValue();
      var config = UNIT_CONFIG[unit];

      if (precisionInput) {
        precisionInput.min = String(config.min);
        precisionInput.max = String(config.max);
        precisionInput.title = config.title;

        var current = Number(precisionInput.value);
        if (precisionInput.value !== "" && Number.isFinite(current)) {
          if (current < config.min) precisionInput.value = String(config.min);
          if (current > config.max) precisionInput.value = String(config.max);
        }
      }

      var label = precisionInput && precisionInput.parentNode
        ? precisionInput.parentNode.querySelector("label")
        : null;
      if (label) label.textContent = config.label;
    }

    function run() {
      out.classList.remove("todo");
      try {
        var parsed = parseInput(valueInput.value, formatSelect ? formatSelect.value : "decimal");

        var rawTarget = precisionInput ? precisionInput.value.trim() : "";
        if (rawTarget === "") throw new Error("Enter the target precision.");

        var target = Number(rawTarget);
        if (!Number.isInteger(target)) {
          throw new Error("The target must be a whole number.");
        }

        var unit = unitValue();
        var result;
        if (unit === "sigbits") result = roundToSignificantBits(parsed, target);
        else if (unit === "sigdigits") result = roundToSignificantDigits(parsed, target);
        else if (unit === "digits") result = roundToFractionDigits(parsed, target);
        else result = roundToFractionBits(parsed, target);

        out.innerHTML = renderResult(result);
      } catch (err) {
        out.innerHTML = '<span class="err">' + escapeHtml(err.message) + "</span>";
      }
    }

    function syncUnitToFormat() {
      if (!formatSelect || !unitSelect) return;
      var binary = formatSelect.value === "binary";
      var current = unitSelect.value;

      if (binary) {
        if (current === "sigdigits") unitSelect.value = "sigbits";
        else if (current === "digits") unitSelect.value = "bits";
      } else {
        if (current === "sigbits") unitSelect.value = "sigdigits";
        else if (current === "bits") unitSelect.value = "digits";
      }

      syncUnitUi();
      run();
    }

    button.addEventListener("click", run);
    if (formatSelect) formatSelect.addEventListener("change", syncUnitToFormat);
    if (unitSelect) {
      unitSelect.addEventListener("change", function () {
        syncUnitUi();
        run();
      });
    }

    [valueInput, precisionInput].forEach(function (el) {
      if (!el) return;
      el.addEventListener("keydown", function (event) {
        if (event.key === "Enter") {
          event.preventDefault();
          run();
        }
      });
    });

    syncUnitUi();
    run(); // show a worked example on load
  }

  /* Public API*/

  var api = {
    MAX_FRACTION_BITS: MAX_FRACTION_BITS,
    MAX_FRACTION_DIGITS: MAX_FRACTION_DIGITS,
    MAX_SIGNIFICANT_BITS: MAX_SIGNIFICANT_BITS,
    MAX_SIGNIFICANT_DIGITS: MAX_SIGNIFICANT_DIGITS,
    parseInput: parseInput,
    roundToFractionBits: roundToFractionBits,
    roundToFractionDigits: roundToFractionDigits,
    roundToSignificantBits: roundToSignificantBits,
    roundToSignificantDigits: roundToSignificantDigits,
    renderResult: renderResult,
    buildBinaryValue: buildBinaryValue
  };

  global.RoundingEngine = api;

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", bindUi);
    } else {
      bindUi();
    }
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
