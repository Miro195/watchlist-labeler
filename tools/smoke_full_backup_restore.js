#!/usr/bin/env node

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { validateFullBackup } = require("./validate_full_backup");

const root = path.resolve(__dirname, "..");
const appPath = path.join(root, "app.js");

function main() {
  const result = runRestoreSmoke();
  const validation = validateFullBackup(result.backupPayload);
  if (!validation.valid) {
    console.error(validation.errors.join("\n"));
    process.exit(1);
  }
  delete result.backupPayload;
  result.validatorWarnings = validation.warnings.length;
  console.log(JSON.stringify(result, null, 2));
  console.log("\nOK: full backup restore preserves symbols, labels, names, sections and filter presets.");
}

function runRestoreSmoke() {
  const appSource = fs.readFileSync(appPath, "utf8").replace(/\ninit\(\);\n/, "\n// init skipped by smoke_full_backup_restore.js\n");
  const sandbox = createSandbox();
  const smokeCode = `
setSymbols(parseSymbols("NASDAQ:NVDA,NASDAQ:AMD,NYSE:TSM"), "Backup Smoke", { saveSymbols: false });
labelsBySymbol = {
  "NASDAQ:NVDA": {
    labels: [
      { name: "ai_infra", score: 4 },
      { name: "gpu", score: 4 },
      { name: "us", score: 2 },
      { name: "size_mega", score: 2 }
    ],
    confidence: 4,
    notes: "restore smoke"
  },
  "NASDAQ:AMD": {
    labels: [
      { name: "cpu", score: 4 },
      { name: "gpu", score: 3 },
      { name: "us", score: 2 },
      { name: "size_mega", score: 2 }
    ],
    confidence: 3,
    notes: ""
  }
};
customCompanyNames = { "NYSE:TSM": "Taiwan Semiconductor" };
labelOrder = ["ai_infra", "gpu", "cpu", "us", "size_mega"];
filterSections = [
  { id: "compute", title: "Compute", labels: ["ai_infra", "gpu", "cpu"] },
  { id: "region", title: "Region", labels: ["us"] },
  { id: "size", title: "Size", labels: ["size_mega"] }
];
filterPresets = [
  {
    id: "gpu-core",
    name: "GPU Core",
    query: "gpu NOT china",
    filterMode: "AND",
    includeLabels: ["gpu"],
    excludeLabels: ["china"],
    dashboardMode: null
  }
];
tableSort = { key: "name", direction: "asc" };
const __backup = buildFullBackupPayload();
const __validation = validateFullBackupPayload(__backup);
if (!__validation.valid) throw new Error(__validation.errors.join("\\n"));
globalThis.__restoreBackupPayload = __backup;

symbols = parseSymbols("NASDAQ:ORCL");
selectedSymbol = "NASDAQ:ORCL";
currentDatasetName = "Clobbered";
labelsBySymbol = {};
customCompanyNames = {};
labelOrder = [];
filterSections = [];
filterPresets = [];
tableSort = { key: "input", direction: "desc" };

applyFullBackupPayload(__backup);

if (currentDatasetName !== "Backup Smoke") throw new Error("Dataset name was not restored.");
if (symbols.map((row) => row.symbol).join(",") !== "NASDAQ:NVDA,NASDAQ:AMD,NYSE:TSM") {
  throw new Error("Symbols were not restored in order.");
}
if (!labelsBySymbol["NASDAQ:NVDA"]?.labels?.some((label) => label.name === "gpu" && label.score === 4)) {
  throw new Error("NVDA labels were not restored.");
}
if (customCompanyNames["NYSE:TSM"] !== "Taiwan Semiconductor") {
  throw new Error("Custom company names were not restored.");
}
if (filterPresets.length !== 1 || filterPresets[0].id !== "gpu-core") {
  throw new Error("Filter presets were not restored.");
}
if (tableSort.key !== "name" || tableSort.direction !== "asc") {
  throw new Error("Table sort was not restored.");
}
const __computeSection = filterSections.find((section) => section.id === "compute");
if (!__computeSection || !__computeSection.labels.includes("gpu")) {
  throw new Error("Filter sections were not restored.");
}
globalThis.__restoreSmokeResult = {
  datasetName: currentDatasetName,
  symbolCount: symbols.length,
  firstSymbol: symbols[0].symbol,
  restoredNvdaLabels: labelsBySymbol["NASDAQ:NVDA"].labels.length,
  filterPresetCount: filterPresets.length,
  filterSectionCount: filterSections.length,
  tableSort,
  storedPresetJson: localStorage.getItem(FILTER_PRESETS_STORAGE_KEY)
};
`;

  vm.runInNewContext(`${appSource}\n${smokeCode}`, sandbox, {
    filename: "app.js",
    timeout: 10000
  });

  return {
    ...sandbox.__restoreSmokeResult,
    backupPayload: sandbox.__restoreBackupPayload
  };
}

function createSandbox() {
  const storage = new Map();
  const documentBody = createMockElement();

  return {
    alert(message) {
      throw new Error(String(message));
    },
    console,
    document: {
      body: documentBody,
      createDocumentFragment() {
        return createMockElement();
      },
      createElement: createMockElement,
      execCommand() {
        return true;
      },
      querySelector() {
        return createMockElement();
      },
      querySelectorAll() {
        return [];
      }
    },
    fetch: async () => {
      throw new Error("fetch disabled in smoke test");
    },
    localStorage: {
      getItem(key) {
        return storage.has(key) ? storage.get(key) : null;
      },
      setItem(key, value) {
        storage.set(key, String(value));
      },
      removeItem(key) {
        storage.delete(key);
      }
    },
    navigator: {},
    window: {
      location: {
        reload() {}
      }
    }
  };
}

function createMockElement() {
  return {
    addEventListener() {},
    appendChild() {},
    classList: {
      contains() {
        return false;
      },
      toggle() {
        return false;
      }
    },
    click() {},
    disabled: false,
    hidden: false,
    innerHTML: "",
    querySelector() {
      return createMockElement();
    },
    querySelectorAll() {
      return [];
    },
    remove() {},
    select() {},
    setAttribute() {},
    style: {},
    textContent: "",
    value: ""
  };
}

main();
