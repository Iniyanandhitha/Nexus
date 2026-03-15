pragma circom 2.1.6;

include "node_modules/circomlib/circuits/comparators.circom";

/**
 * SpendingLimit — ZK Guardrail Circuit
 *
 * Proves that an agent's cumulative spend + a new amount does NOT exceed
 * the daily spending limit, WITHOUT revealing the limit or past spend.
 *
 * Private inputs:
 *   - currentSpend : agent's total spend so far today (hidden strategy)
 *   - dailyLimit   : maximum allowed daily spend (hidden budget)
 *
 * Public inputs:
 *   - newAmount    : the amount being requested in this transaction
 *
 * Constraint: currentSpend + newAmount <= dailyLimit
 *
 * We use 64-bit comparators (enough for USDC with 6 decimals: max ~18.4T)
 */
template SpendingLimit() {
    // ── Signals ──────────────────────────────────────────────────
    signal input currentSpend;   // private
    signal input dailyLimit;     // private
    signal input newAmount;      // public

    signal output valid;

    // ── Intermediate ─────────────────────────────────────────────
    signal totalSpend;
    totalSpend <== currentSpend + newAmount;

    // ── Constraint: totalSpend <= dailyLimit ─────────────────────
    // LessEqThan(n) outputs 1 if in[0] <= in[1], 0 otherwise
    // n = number of bits (64 bits supports values up to 2^64 - 1)
    component leq = LessEqThan(64);
    leq.in[0] <== totalSpend;
    leq.in[1] <== dailyLimit;

    // Force the proof to be valid only when within limit
    leq.out === 1;
    valid <== leq.out;
}

component main { public [newAmount] } = SpendingLimit();
