#!/usr/bin/env node

const fs = require("fs");
const path = require("path");

const VALID_TABLE_SORT_KEYS = new Set(["input", "ticker", "name", "score"]);
const VALID_TABLE_SORT_DIRECTIONS = new Set(["asc", "desc"]);
const VALID_THEMES = new Set(["light", "dark"]);

function main() {
  const filePath = process.argv[2];
  if (!filePath) {
    printUsage();
    process.exit(1);
  }

  const absolutePath = path.resolve(process.cwd(), filePath);
  const payload = readJson(absolutePath);
  const result = validateFullBackup(payload);

  printSummary(absolutePath, payload, result);

  if (!result.valid) {
    process.exit(1);
  }
}

function readJson(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch (error) {
    console.error(`Could not read JSON: ${filePath}`);
    console.error(error.message);
    process.exit(1);
  }
}

function validateFullBackup(payload) {
  const errors = [];
  const warnings = [];

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return { valid: false, errors: ["Payload is not a JSON object."], warnings };
  }

  requireValue(payload.kind, "kind", errors);
  requireValue(payload.schemaVersion, "schemaVersion", errors);
  requireValue(payload.datasetId, "datasetId", errors);
  requireValue(payload.datasetName, "datasetName", errors);
  requireValue(payload.exportedAt, "exportedAt", errors);

  if (payload.kind !== "watchlist-labeler-full-backup") errors.push("kind must be watchlist-labeler-full-backup.");
  if (payload.schemaVersion !== "1.0.0") warnings.push(`schemaVersion is ${payload.schemaVersion}; validator was built for 1.0.0.`);
  if (!isIsoDate(payload.exportedAt)) warnings.push("exportedAt is not a valid ISO date.");

  validateCounts(payload.counts, payload, errors);
  validateSymbols(payload.symbols, errors);
  validateLabelsBySymbol(payload.labelsBySymbol, payload.symbols, errors, warnings);
  validateStringArray(payload.labelOrder, "labelOrder", errors);
  validateFilterSections(payload.filterSections, errors);
  validateFilterPresets(payload.filterPresets, errors);
  validateCustomCompanyNames(payload.customCompanyNames, errors);
  validateTableSort(payload.tableSort, errors);
  validateTheme(payload.theme, errors);

  return { valid: errors.length === 0, errors, warnings };
}

function validateCounts(counts, payload, errors) {
  if (!counts || typeof counts !== "object" || Array.isArray(counts)) {
    errors.push("counts must be an object.");
    return;
  }
  for (const key of ["symbols", "labeledSymbols", "customCompanyNames", "labelOrder", "filterSections", "filterPresets"]) {
    requireNonNegativeNumber(counts[key], `counts.${key}`, errors);
  }
  if (Array.isArray(payload.symbols) && counts.symbols !== payload.symbols.length) errors.push("counts.symbols does not match symbols.length.");
  if (payload.customCompanyNames && typeof payload.customCompanyNames === "object" && !Array.isArray(payload.customCompanyNames) && counts.customCompanyNames !== Object.keys(payload.customCompanyNames).length) {
    errors.push("counts.customCompanyNames does not match customCompanyNames keys.");
  }
  if (Array.isArray(payload.labelOrder) && counts.labelOrder !== payload.labelOrder.length) errors.push("counts.labelOrder does not match labelOrder.length.");
  if (Array.isArray(payload.filterSections) && counts.filterSections !== payload.filterSections.length) errors.push("counts.filterSections does not match filterSections.length.");
  if (Array.isArray(payload.filterPresets) && counts.filterPresets !== payload.filterPresets.length) errors.push("counts.filterPresets does not match filterPresets.length.");
  if (typeof counts.labeledSymbols === "number" && typeof counts.symbols === "number" && counts.labeledSymbols > counts.symbols) {
    errors.push("counts.labeledSymbols cannot exceed counts.symbols.");
  }
}

function validateSymbols(symbols, errors) {
  if (!Array.isArray(symbols)) {
    errors.push("symbols must be an array.");
    return;
  }
  const seen = new Set();
  for (const symbol of symbols) {
    if (typeof symbol !== "string" || !/^[A-Z0-9_.-]+:[A-Z0-9_.-]+$/.test(symbol)) {
      errors.push(`Invalid TradingView symbol ${String(symbol)}.`);
      continue;
    }
    if (seen.has(symbol)) errors.push(`Duplicate symbol ${symbol}.`);
    seen.add(symbol);
  }
}

function validateLabelsBySymbol(labelsBySymbol, symbols = [], errors, warnings) {
  if (!labelsBySymbol || typeof labelsBySymbol !== "object" || Array.isArray(labelsBySymbol)) {
    errors.push("labelsBySymbol must be an object.");
    return;
  }
  const activeSymbols = new Set(Array.isArray(symbols) ? symbols : []);
  for (const [symbol, record] of Object.entries(labelsBySymbol)) {
    if (!/^[A-Z0-9_.-]+:[A-Z0-9_.-]+$/.test(symbol)) errors.push(`labelsBySymbol has invalid symbol key ${symbol}.`);
    if (!activeSymbols.has(symbol)) warnings.push(`${symbol} is an orphan label record not present in symbols.`);
    validateLabelRecord(record, `labelsBySymbol.${symbol}`, errors);
  }
}

function validateLabelRecord(record, label, errors) {
  if (!record || typeof record !== "object" || Array.isArray(record)) {
    errors.push(`${label} must be an object.`);
    return;
  }
  if (!Array.isArray(record.labels)) {
    errors.push(`${label}.labels must be an array.`);
  } else {
    const seen = new Set();
    for (const item of record.labels) {
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        errors.push(`${label}.labels entries must be objects.`);
        continue;
      }
      requireValue(item.name, `${label}.labels.name`, errors);
      if (seen.has(item.name)) errors.push(`${label} has duplicate label ${item.name}.`);
      seen.add(item.name);
      if (typeof item.score !== "number" || item.score < 0 || item.score > 4) errors.push(`${label}.${item.name || "label"} score must be between 0 and 4.`);
    }
  }
  if (record.confidence !== undefined && (typeof record.confidence !== "number" || record.confidence < 1 || record.confidence > 5)) {
    errors.push(`${label}.confidence must be between 1 and 5.`);
  }
  if (record.notes !== undefined && typeof record.notes !== "string") errors.push(`${label}.notes must be a string.`);
}

function validateStringArray(value, label, errors) {
  if (!Array.isArray(value)) {
    errors.push(`${label} must be an array.`);
    return;
  }
  for (const item of value) {
    if (typeof item !== "string") errors.push(`${label} must contain strings.`);
  }
}

function validateFilterSections(filterSections, errors) {
  if (!Array.isArray(filterSections)) {
    errors.push("filterSections must be an array.");
    return;
  }
  for (const section of filterSections) {
    if (!section || typeof section !== "object" || Array.isArray(section)) {
      errors.push("filterSections entries must be objects.");
      continue;
    }
    if (typeof (section.name || section.title || section.id) !== "string") errors.push("filterSections entries need name, title or id.");
    validateStringArray(section.labels, "filterSections.labels", errors);
  }
}

function validateFilterPresets(filterPresets, errors) {
  if (!Array.isArray(filterPresets)) {
    errors.push("filterPresets must be an array.");
    return;
  }
  for (const preset of filterPresets) {
    if (!preset || typeof preset !== "object" || Array.isArray(preset)) {
      errors.push("filterPresets entries must be objects.");
      continue;
    }
    requireValue(preset.id, "filterPresets.id", errors);
    requireValue(preset.name, "filterPresets.name", errors);
    if (typeof preset.query !== "string") errors.push(`${preset.id || "filterPreset"}.query must be a string.`);
    if (!["AND", "OR"].includes(preset.filterMode)) errors.push(`${preset.id || "filterPreset"}.filterMode must be AND or OR.`);
    validateStringArray(preset.includeLabels, `${preset.id || "filterPreset"}.includeLabels`, errors);
    validateStringArray(preset.excludeLabels, `${preset.id || "filterPreset"}.excludeLabels`, errors);
  }
}

function validateCustomCompanyNames(customCompanyNames, errors) {
  if (!customCompanyNames || typeof customCompanyNames !== "object" || Array.isArray(customCompanyNames)) {
    errors.push("customCompanyNames must be an object.");
    return;
  }
  for (const [key, value] of Object.entries(customCompanyNames)) {
    if (typeof key !== "string" || !key) errors.push("customCompanyNames keys must be non-empty strings.");
    if (typeof value !== "string" || !value.trim()) errors.push(`customCompanyNames.${key} must be a non-empty string.`);
  }
}

function validateTableSort(tableSort, errors) {
  if (!tableSort || typeof tableSort !== "object" || Array.isArray(tableSort)) {
    errors.push("tableSort must be an object.");
    return;
  }
  if (!VALID_TABLE_SORT_KEYS.has(tableSort.key)) errors.push("tableSort.key is invalid.");
  if (!VALID_TABLE_SORT_DIRECTIONS.has(tableSort.direction)) errors.push("tableSort.direction is invalid.");
}

function validateTheme(theme, errors) {
  if (theme !== undefined && !VALID_THEMES.has(theme)) errors.push("theme must be light or dark.");
}

function requireValue(value, label, errors) {
  if (value === undefined || value === null || value === "") errors.push(`Missing ${label}.`);
}

function requireNonNegativeNumber(value, label, errors) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) errors.push(`${label} must be a non-negative number.`);
}

function isIsoDate(value) {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

function printSummary(filePath, payload, result) {
  console.log(`Full backup: ${filePath}`);
  console.log(`Dataset: ${payload?.datasetId || "unknown"}`);
  console.log(`Schema: ${payload?.schemaVersion || "unknown"}`);
  console.log(`Symbols: ${payload?.symbols?.length || 0}`);
  console.log(`Label records: ${payload?.labelsBySymbol ? Object.keys(payload.labelsBySymbol).length : 0}`);
  console.log(`Filter presets: ${payload?.filterPresets?.length || 0}`);

  if (result.warnings.length) {
    console.log("\nWarnings:");
    for (const warning of result.warnings) console.log(`- ${warning}`);
  }

  if (result.errors.length) {
    console.error("\nErrors:");
    for (const error of result.errors) console.error(`- ${error}`);
    return;
  }

  console.log("\nOK: full backup passed validation.");
}

function printUsage() {
  console.log("Usage:");
  console.log("  node tools/validate_full_backup.js <path-to-full-backup.json>");
}

if (require.main === module) {
  main();
}

module.exports = {
  validateFullBackup
};
