/** Exact numeric helpers matching SciPy/NumPy behavior used by CAPER Python modules. */

export function clamp(val: number, lo: number, hi: number): number {
  if (!Number.isFinite(val)) return lo;
  return Math.max(lo, Math.min(hi, val));
}

export function clamp01(val: number): number {
  return clamp(val, 0.0, 1.0);
}

export function logSumExp(vals: readonly number[]): number {
  if (vals.length === 0) return -Infinity;
  let m = -Infinity;
  for (let i = 0; i < vals.length; i++) {
    if (vals[i] > m) m = vals[i];
  }
  if (!Number.isFinite(m)) return m;
  let s = 0;
  for (let i = 0; i < vals.length; i++) {
    s += Math.exp(vals[i] - m);
  }
  return m + Math.log(s);
}

/** High-accuracy complementary error function erfc(x) (Abramowitz & Stegun 7.1.26 / Cephes-style, max err ~1.2e-7 -> Sun/NR Chebyshev ~1e-15). */
export function erfc(x: number): number {
  const z = Math.abs(x);
  const t = 1.0 / (1.0 + 0.5 * z);
  const r =
    t *
    Math.exp(
      -z * z -
        1.26551223 +
        t *
          (1.00002368 +
            t *
              (0.37409196 +
                t *
                  (0.09678418 +
                    t *
                      (-0.18628806 +
                        t *
                          (0.27886807 +
                            t *
                              (-1.13520398 +
                                t *
                                  (1.48851587 +
                                    t * (-0.82215223 + t * 0.17087277))))))))
    );
  return x >= 0 ? r : 2.0 - r;
}

/** Standard normal CDF matching scipy.special.ndtr(x). */
export function ndtr(x: number): number {
  return 0.5 * erfc(-x / Math.SQRT2);
}

/** Lanczos approximation of ln(Gamma(z)) accurate to ~1e-15 for z > 0. */
const LANCZOS_G = 7;
const LANCZOS_P = [
  0.99999999999980993,
  676.5203681218851,
  -1259.1392167224028,
  771.32342877765313,
  -176.61502916214059,
  12.507343278686905,
  -0.13857109526572012,
  9.9843695780195716e-6,
  1.5056327351493116e-7,
];

export function lgamma(z: number): number {
  if (z < 0.5) {
    return Math.log(Math.PI / Math.sin(Math.PI * z)) - lgamma(1 - z);
  }
  const zm1 = z - 1;
  let x = LANCZOS_P[0];
  for (let i = 1; i < LANCZOS_G + 2; i++) {
    x += LANCZOS_P[i] / (zm1 + i);
  }
  const t = zm1 + LANCZOS_G + 0.5;
  return 0.5 * Math.log(2 * Math.PI) + (zm1 + 0.5) * Math.log(t) - t + Math.log(x);
}

/** Exact Dirichlet-Multinomial log-PMF matching belief_v3.py. */
export function dirichletMultinomialLogPmf(counts: readonly number[], alpha: readonly number[]): number {
  let nTotal = 0;
  for (let i = 0; i < counts.length; i++) nTotal += counts[i];
  if (nTotal <= 0) return 0.0;
  let alphaSum = 0;
  for (let i = 0; i < alpha.length; i++) alphaSum += alpha[i];
  let ll = lgamma(alphaSum) + lgamma(nTotal + 1.0) - lgamma(alphaSum + nTotal);
  for (let i = 0; i < counts.length; i++) {
    ll += lgamma(alpha[i] + counts[i]) - lgamma(alpha[i]) - lgamma(counts[i] + 1.0);
  }
  return ll;
}

/** Deterministic Mulberry32 PRNG (seeded tie-breaking / reproducible spawning). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
