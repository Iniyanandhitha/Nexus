#!/bin/bash
# ═══════════════════════════════════════════════════════════════
# Arcane Protocol — ZK Circuit Build Script
# Compiles the Circom circuit, performs trusted setup,
# generates the Solidity verifier, and runs a test proof.
# ═══════════════════════════════════════════════════════════════

set -e

CIRCUIT_NAME="spending_limit"
BUILD_DIR="build"
CONTRACTS_DIR="../contracts"

echo "╔══════════════════════════════════════════╗"
echo "║   Arcane ZK Circuit Builder              ║"
echo "╚══════════════════════════════════════════╝"

# ── Step 1: Create build directory ────────────────────────────
mkdir -p $BUILD_DIR

# ── Step 2: Compile the circuit ───────────────────────────────
echo ""
echo "▸ [1/6] Compiling circuit..."
circom ${CIRCUIT_NAME}.circom \
  --r1cs \
  --wasm \
  --sym \
  --c \
  -l .. \
  --output $BUILD_DIR

echo "  ✓ Circuit compiled: $(cat $BUILD_DIR/${CIRCUIT_NAME}.r1cs | wc -c) bytes"

# ── Step 3: Generate witness ──────────────────────────────────
echo ""
echo "▸ [2/6] Generating witness from input.json..."
cd $BUILD_DIR/${CIRCUIT_NAME}_js
node generate_witness.js ${CIRCUIT_NAME}.wasm ../../input.json ../witness.wtns
cd ../..
echo "  ✓ Witness generated"

# ── Step 4: Powers of Tau (Phase 1) ──────────────────────────
echo ""
echo "▸ [3/6] Powers of Tau ceremony (dev-grade)..."
if [ ! -f "$BUILD_DIR/pot12_final.ptau" ]; then
  npx snarkjs powersoftau new bn128 12 $BUILD_DIR/pot12_0000.ptau -v
  npx snarkjs powersoftau contribute $BUILD_DIR/pot12_0000.ptau $BUILD_DIR/pot12_0001.ptau \
    --name="Arcane Dev Contribution" -v -e="arcane-random-entropy"
  npx snarkjs powersoftau prepare phase2 $BUILD_DIR/pot12_0001.ptau $BUILD_DIR/pot12_final.ptau -v
  echo "  ✓ Powers of Tau complete"
else
  echo "  ✓ Powers of Tau already exists (skipping)"
fi

# ── Step 5: Phase 2 (circuit-specific setup) ─────────────────
echo ""
echo "▸ [4/6] Circuit-specific setup (Groth16)..."
npx snarkjs groth16 setup $BUILD_DIR/${CIRCUIT_NAME}.r1cs $BUILD_DIR/pot12_final.ptau $BUILD_DIR/${CIRCUIT_NAME}_0000.zkey
npx snarkjs zkey contribute $BUILD_DIR/${CIRCUIT_NAME}_0000.zkey $BUILD_DIR/${CIRCUIT_NAME}_final.zkey \
  --name="Arcane Circuit Key" -v -e="arcane-circuit-entropy"
npx snarkjs zkey export verificationkey $BUILD_DIR/${CIRCUIT_NAME}_final.zkey $BUILD_DIR/verification_key.json
echo "  ✓ Groth16 keys generated"

# ── Step 6: Generate & verify proof ──────────────────────────
echo ""
echo "▸ [5/6] Generating proof..."
npx snarkjs groth16 prove $BUILD_DIR/${CIRCUIT_NAME}_final.zkey $BUILD_DIR/witness.wtns $BUILD_DIR/proof.json $BUILD_DIR/public.json
echo "  ✓ Proof generated"

echo ""
echo "▸ [5b/6] Verifying proof..."
npx snarkjs groth16 verify $BUILD_DIR/verification_key.json $BUILD_DIR/public.json $BUILD_DIR/proof.json
echo "  ✓ Proof verified!"

# ── Step 7: Export Solidity verifier ────────────────────────
echo ""
echo "▸ [6/6] Exporting Solidity verifier..."
npx snarkjs zkey export solidityverifier $BUILD_DIR/${CIRCUIT_NAME}_final.zkey $CONTRACTS_DIR/ZKVerifier.sol

# Fix the contract name from the default
sed -i 's/contract Groth16Verifier/contract ZKVerifier/' $CONTRACTS_DIR/ZKVerifier.sol

echo "  ✓ ZKVerifier.sol written to contracts/"

echo ""
echo "╔══════════════════════════════════════════╗"
echo "║   ✓ Build Complete!                      ║"
echo "╚══════════════════════════════════════════╝"
echo ""
echo "Files:"
echo "  • $BUILD_DIR/proof.json         — generated proof"
echo "  • $BUILD_DIR/public.json        — public signals"
echo "  • $BUILD_DIR/verification_key.json — verification key"
echo "  • $CONTRACTS_DIR/ZKVerifier.sol  — on-chain verifier"
