# CSARCH2 Case Project #2 - Group 3

## Machine Assigned: Machine 3 (IEEE 754 Double Precision)

### Specifications Covered:
1. Convert decimal to binary double-precision (Binary with spacing, Hex, Decimal) - **Completed**
2. Demonstrate rounding methods (Chopping, Round-up, Round-down, Round-to-nearest ties-to-even) - **Completed**
3. Perform arithmetic operations (Addition and Multiplication using GRS) - **In Progress**

### Rounding methods (Section 2)
Input a value in decimal or binary form, choose a precision mode, and enter the target number of bits or digits. Four modes are available:

- **Significant digits** (default for decimal input) — keep N digits counted from the leading digit of the significand; this matches the precision of a decimal floating-point format.
- **Significant bits** (default for binary input) — keep N bits counted from the leading 1 of the significand; this matches the precision of a binary floating-point format (up to 53 for binary64).
- **Fraction bits** — keep N bits after the binary point (fixed-point cut).
- **Fraction digits** — keep N digits after the decimal point (fixed-point cut).

The unit follows the input format: decimal → digits, binary → bits. The page shows the truncated significand, the discarded bits (GRS) or digits, and the result of all four methods:

- **Chopping** — truncate toward zero
- **Round-up** — toward +∞
- **Round-down** — toward −∞
- **Round-to-nearest, ties-to-even** — compare G, R and S; on an exact tie keep the last bit/digit even

All arithmetic uses exact `BigInt` rationals, so the demonstration is not affected by JavaScript floating-point error.

### Live Deployment
[Insert your GitHub Pages link here]

### YouTube Video
[Insert video link here]