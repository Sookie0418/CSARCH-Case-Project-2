# CSARCH2 Case Project #2 - Group 3

## Machine Assigned: Machine 3 (IEEE 754 Double Precision)

### Live Deployment
**Website Link:** https://sookie0418.github.io/CSARCH-Case-Project-2/

### YouTube Video
**Video Link:** https://youtu.be/F5vspyqeUHE

---

## Project Overview
This project is a web-based simulator for **Machine 3: Binary 64-bit Floating-Point Machine**. It demonstrates IEEE 754 double-precision operations, including decimal-to-binary conversion, various rounding methods, and arithmetic operations (Addition and Multiplication) utilizing the GRS (Guard, Round, Sticky) method.

## Specifications Covered:
1. **Convert decimal to binary double-precision:** Includes special cases (NaN, Infinity, Zero, Subnormal) with output in binary (color-coded with proper spacing), hexadecimal, and decimal.
2. **Demonstrate rounding methods:** Implementation of Chopping, Round-up (towards +∞), Round-down (towards -∞), and Round-to-nearest ties-to-even.
3. **Perform arithmetic operations:** Addition and Multiplication using the GRS method, with a step-by-step algorithmic trace and final result in Binary, Hex, and Decimal.

---

## Rounding Methods (Section 2)
Input a value in decimal or binary form, choose a precision mode, and enter the target number of bits or digits. Four modes are available:
- **Significant digits** (default for decimal input) - keep N digits counted from the leading digit of the significand.
- **Significant bits** (default for binary input) - keep N bits counted from the leading 1 of the significand (up to 53 for binary64).
- **Fraction bits** - keep N bits after the binary point.
- **Fraction digits** - keep N digits after the decimal point.

---

## Analysis of Test Cases

### 1. Conversion Test Cases
The simulator was tested against normal, special, and edge cases to ensure accurate IEEE 754 encoding.
*   **Normal Number (`12.375`):** Successfully converted to `0x4028C00000000000`. The program correctly identified the sign bit (`0`), calculated the biased exponent (`10000000010` or `1026`), and extracted the normalized mantissa.
*   **Positive Infinity (`Infinity`):** The simulator correctly identified the all-1s exponent (`11111111111`) and all-0s mantissa, outputting `0x7FF0000000000000` with a classification of "Infinity."
*   **Negative Zero (`-0`):** Correctly detected the sign bit (`1`) alongside an all-0s exponent and mantissa, outputting `0x8000000000000000`.
*   **Subnormal Edge Case (`5e-324`):** The smallest possible positive double. The program accurately detected the all-0s exponent and a non-zero mantissa, classifying it as "Subnormal" and returning the correct hex representation.

### 2. Rounding Methods Analysis
The program demonstrates the four required rounding methods. 
*   **Ties-to-Even Demonstration:** When rounding `1.25` to 1 significant digit, chopping results in `1.2`. The "Round-to-nearest, ties-to-even" method also returns `1.2` because the discarded digit is exactly `5` (a tie), and the kept digit (`2`) is even. If the input were `1.35`, the tie would force a round-up to `1.4` because `3` is odd.
*   **Negative Numbers:** For negative inputs, Round-up (towards +∞) and Round-down (towards -∞) behave differently than one might intuitively expect. Round-up truncates toward zero (e.g., `-1.5` becomes `-1`), while Round-down pushes further away from zero (e.g., `-1.5` becomes `-2`). The simulator handles this correctly using the sign bit to adjust the rounding direction.
*   **Special Values:** When `Infinity` or `NaN` is passed into the rounding section, the program bypasses the arithmetic logic and correctly notes that IEEE 754 special values are not subject to rounding.

### 3. Arithmetic Operations (GRS Method) Analysis
The GRS method is critical for maintaining precision when aligning operands of different magnitudes.
*   **Addition (`12.375 + 3.5`):** The program aligns the exponents by shifting the smaller operand's significand to the right. The bits shifted out are stored in the Guard (G), Round (R), and Sticky (S) bits. 
*   **Multiplication (`12.375 * 3.5`):** The program performs a 106-bit significand multiplication. It then truncates the product to 53 bits and uses the discarded bits to set the GRS values.
*   **GRS Rounding Decision:** In both operations, the simulator applies the standard IEEE 754 rounding rule using the GRS bits:
    *   If G=1 and (R=1 or S=1), round up.
    *   If G=1, R=0, and S=0 (exact tie), round up only if the LSB (Least Significant Bit) of the kept significand is odd (ties-to-even).
    *   Otherwise, truncate (chop).
*   **Special Case (`Infinity + -Infinity`):** The step-by-step trace correctly detects this invalid operation and returns `NaN`.