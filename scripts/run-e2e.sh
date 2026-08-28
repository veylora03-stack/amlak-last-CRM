#!/bin/bash
# Run all E2E test suites and collect results
cd /home/z/my-project

RESULTS_FILE="/home/z/my-project/tests/e2e-results.txt"
echo "E2E Test Results - $(date)" > "$RESULTS_FILE"
echo "========================================" >> "$RESULTS_FILE"

TOTAL_PASSED=0
TOTAL_FAILED=0
TOTAL_SKIPPED=0

for suite in auth leads deals pipeline tasks activities dashboard full-sales-flow responsive security performance; do
  echo "Running $suite..."
  OUTPUT=$(timeout 180 npx playwright test --project=desktop-chrome tests/e2e/${suite}.spec.ts --reporter=line --timeout=60000 2>&1)
  EXIT_CODE=$?
  
  # Extract pass/fail counts from output
  PASSED=$(echo "$OUTPUT" | grep -oP '\d+ passed' | head -1 | grep -oP '\d+' || echo "0")
  FAILED=$(echo "$OUTPUT" | grep -oP '\d+ failed' | head -1 | grep -oP '\d+' || echo "0")
  
  echo "" >> "$RESULTS_FILE"
  echo "=== $suite ===" >> "$RESULTS_FILE"
  echo "Exit code: $EXIT_CODE" >> "$RESULTS_FILE"
  echo "Passed: $PASSED, Failed: $FAILED" >> "$RESULTS_FILE"
  echo "$OUTPUT" | tail -10 >> "$RESULTS_FILE"
  
  TOTAL_PASSED=$((TOTAL_PASSED + PASSED))
  TOTAL_FAILED=$((TOTAL_FAILED + FAILED))
  
  echo "  $suite: $PASSED passed, $FAILED failed"
done

echo "" >> "$RESULTS_FILE"
echo "========================================" >> "$RESULTS_FILE"
echo "TOTAL: $TOTAL_PASSED passed, $TOTAL_FAILED failed" >> "$RESULTS_FILE"
echo "Done. Total: $TOTAL_PASSED passed, $TOTAL_FAILED failed"
