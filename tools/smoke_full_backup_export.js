#!/usr/bin/env node

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { validateFullBackup } = require("./validate_full_backup");

const root = path.resolve(__dirname, "..");
const appPath = path.join(root, "app.js");
const watchlistPath = path.join(root, "input", "demo-watchlist.txt");

function main() {
  const payload = buildBackupFromApp();
  const result = validateFullBackup(payload);
  if (!result.valid) {
    console.error(result.errors.join("\n"));
    process.exit(1);
  }
  const summary = {
    datasetId: payload.datasetId,
    schemaVersion: payload.schemaVersion,
    symbolCount: payload.symbols.length,
    labeledSymbols: payload.counts.labeledSymbols,
    labelOrderCount: payload.counts.labelOrder,
    filterSectionCount: payload.counts.filterSections,
    filterPresetCount: payload.counts.filterPresets,
    tableSort: payload.tableSort,
    customCompanyNameCount: payload.counts.customCompanyNames,
    validatorWarnings: result.warnings.length
  };

  console.log(JSON.stringify(summary, null, 2));
  console.log("\nOK: current app.js builds a valid full backup payload.");
}

function buildBackupFromApp() {
  const appSource = fs.readFileSync(appPath, "utf8").replace(/\ninit\(\);\n/, "\n// init skipped by smoke_full_backup_export.js\n");
  const watchlist = fs.readFileSync(watchlistPath, "utf8");
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const embedded = html.split('<script type="text/plain" id="seedWatchlist">')[1]?.split('</script>')[0];
  if (embedded?.trim() !== watchlist.trim()) throw new Error("The offline starter differs from the text file.");
  const sandbox = createSandbox(watchlist);
  const smokeCode = `
const demo = parseSymbolInput(__watchlist);
if (demo.symbols.length !== 12 || demo.summary.duplicateInputCount !== 1 || demo.summary.invalidCount !== 0) throw new Error("Unexpected starter watchlist.");
symbols = demo.symbols;
currentDatasetName = DEFAULT_DATASET_NAME;
labelsBySymbol = {};
customCompanyNames = {};
labelOrder = [];
filterSections = cloneDefaultFilterSections();
filterPresets = [
  {
    id: "ai-gpu-ex-china",
    name: "AI GPU ex China",
    query: "ai_infra + gpu NOT china",
    filterMode: "AND",
    includeLabels: ["ai_infra", "gpu"],
    excludeLabels: ["china"],
    dashboardMode: null
  }
];
tableSort = { key: "score", direction: "desc" };
seedKnownLabels();
syncLabelOrderWithCurrentLabels();
syncFilterSectionsWithCurrentLabels();
const __payload = buildFullBackupPayload();
const __validation = validateFullBackupPayload(__payload);
if (!__validation.valid) {
  throw new Error(__validation.errors.join("\\n"));
}
if (__payload.symbols.length !== symbols.length) {
  throw new Error("Backup symbols length does not match active symbols.");
}
if (__payload.counts.symbols !== __payload.symbols.length) {
  throw new Error("Backup counts.symbols does not match symbols length.");
}
if (__payload.counts.filterPresets !== 1 || __payload.filterPresets.length !== 1) {
  throw new Error("Backup did not preserve filter presets.");
}
if (__payload.tableSort?.key !== "score" || __payload.tableSort?.direction !== "desc") {
  throw new Error("Backup did not preserve table sort.");
}
globalThis.__smokeBackupPayload = __payload;
`;

  vm.runInNewContext(`${appSource}\n${smokeCode}`, sandbox, {
    filename: "app.js",
    timeout: 10000
  });

  return sandbox.__smokeBackupPayload;
}

function createSandbox(watchlist) {
  const storage = new Map();
  const documentBody = createMockElement();

  return {
    __watchlist: watchlist,
    alert(message) {
      throw new Error(String(message));
    },
    console,
    document: {
      body: documentBody,
      createElement: createMockElement,
      execCommand() {
        return true;
      },
      querySelector(selector) {
        if (selector === "#seedWatchlist") return { textContent: watchlist };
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
