#!/usr/bin/env node

const fs = require("fs");
const path = require("path");

const SYMBOL_PATTERN = /^[A-Z0-9_.-]+:[A-Z0-9_.-]+$/;

function main() {
  const filePath = process.argv[2];
  if (!filePath) {
    printUsage();
    process.exit(1);
  }

  const absolutePath = path.resolve(process.cwd(), filePath);
  const content = readText(absolutePath);
  const result = validateTradingViewText(content);

  console.log(JSON.stringify({
    file: absolutePath,
    symbolCount: result.symbols.length,
    invalidCount: result.invalidTokens.length,
    duplicateCount: result.duplicateSymbols.length,
    exchangeCount: Object.keys(result.exchangeCounts).length,
    exchangeCounts: result.exchangeCounts,
    invalidTokens: result.invalidTokens,
    duplicateSymbols: result.duplicateSymbols
  }, null, 2));

  if (!result.valid) process.exit(1);
  console.log("\nOK: TradingView TXT symbol list passed validation.");
}

function readText(filePath) {
  try {
    return fs.readFileSync(filePath, "utf8");
  } catch (error) {
    console.error(`Could not read TXT: ${filePath}`);
    console.error(error.message);
    process.exit(1);
  }
}

function validateTradingViewText(content) {
  const rawTokens = String(content || "")
    .split(/[\s,]+/)
    .map((token) => token.trim())
    .filter(Boolean);
  const invalidTokens = [];
  const duplicateSymbols = [];
  const symbols = [];
  const seen = new Set();
  const duplicateSeen = new Set();
  const exchangeCounts = {};

  for (const token of rawTokens) {
    if (!SYMBOL_PATTERN.test(token)) {
      invalidTokens.push(token);
      continue;
    }
    if (seen.has(token)) {
      if (!duplicateSeen.has(token)) duplicateSymbols.push(token);
      duplicateSeen.add(token);
      continue;
    }
    seen.add(token);
    symbols.push(token);
    const exchange = token.split(":")[0];
    exchangeCounts[exchange] = (exchangeCounts[exchange] || 0) + 1;
  }

  return {
    valid: symbols.length > 0 && invalidTokens.length === 0 && duplicateSymbols.length === 0,
    symbols,
    invalidTokens,
    duplicateSymbols,
    exchangeCounts
  };
}

function printUsage() {
  console.log("Usage:");
  console.log("  node tools/validate_tradingview_txt.js <path-to-tradingview-symbol-list.txt>");
}

if (require.main === module) {
  main();
}

module.exports = {
  validateTradingViewText
};
