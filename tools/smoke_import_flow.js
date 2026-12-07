#!/usr/bin/env node

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.resolve(__dirname, "..");
const appPath = path.join(root, "app.js");

function main() {
  const result = runImportSmoke();
  console.log(JSON.stringify(result, null, 2));
  console.log("\nOK: import flow preserves the Symbol Library and reports duplicates/invalid symbols.");
}

function runImportSmoke() {
  const appSource = fs.readFileSync(appPath, "utf8").replace(/\ninit\(\);\n/, "\n// init skipped by smoke_import_flow.js\n");
  const sandbox = createSandbox();
  const smokeCode = `
setSymbols(parseSymbols("NASDAQ:NVDA,NASDAQ:AMD"), DEFAULT_DATASET_NAME, { saveSymbols: false });
labelsBySymbol["NASDAQ:ORPHAN"] = { labels: [{ name: "gpu", score: 3 }], confidence: 3, notes: "" };
const __orphanBefore = getOrphanLabelSymbols();
if (JSON.stringify(__orphanBefore) !== JSON.stringify(["NASDAQ:ORPHAN"])) {
  throw new Error("Orphan labels were not detected.");
}
const __clearedOrphans = clearOrphanLabels({ confirm: false });
if (__clearedOrphans !== 1 || getOrphanLabelSymbols().length !== 0) {
  throw new Error("Orphan labels were not cleared.");
}
selectedSymbol = "NASDAQ:NVDA";
els.newLabelInput.value = "demo_review";
addCustomLabel();
if (!hasLabel(selectedSymbol, "demo_review")) throw new Error("Custom label was not added.");
setLabelScore("demo_review", 4);
if (!getLabelRecord(selectedSymbol).labels.some(label => label.name === "demo_review" && label.score === 4)) throw new Error("Label score was not updated.");
removeLabel("gpu");
if (hasLabel(selectedSymbol, "gpu")) throw new Error("Seed label was not removed.");
const __beforeLabels = JSON.stringify(labelsBySymbol["NASDAQ:NVDA"]);
importSymbols("NASDAQ:NVDA NASDAQ:INTC;NASDAQ:INTC,not-a-symbol NYSE:TSM", "Smoke import");
const __summary = lastImportSummary;
if (!__summary) throw new Error("Missing import summary.");
if (__summary.totalTokens !== 5) throw new Error("Unexpected totalTokens.");
if (__summary.validCount !== 3) throw new Error("Unexpected validCount.");
if (__summary.addedCount !== 2) throw new Error("Unexpected addedCount.");
if (__summary.duplicateUniverseCount !== 1) throw new Error("Unexpected duplicateUniverseCount.");
if (__summary.duplicateInputCount !== 1) throw new Error("Unexpected duplicateInputCount.");
if (__summary.invalidCount !== 1) throw new Error("Unexpected invalidCount.");
if (!symbols.some((row) => row.symbol === "NASDAQ:INTC")) throw new Error("New symbol was not added.");
if (!symbols.some((row) => row.symbol === "NYSE:TSM")) throw new Error("Second new symbol was not added.");
if (symbols.filter((row) => row.symbol === "NASDAQ:INTC").length !== 1) throw new Error("Duplicate symbol was added.");
if (JSON.stringify(labelsBySymbol["NASDAQ:NVDA"]) !== __beforeLabels) throw new Error("Existing label record changed during import.");
globalThis.__smokeImportResult = {
  symbolCount: symbols.length,
  selectedSymbol,
  orphanLabels: __orphanBefore,
  clearedOrphans: __clearedOrphans,
  summary: __summary,
  addedSymbols: symbols.map((row) => row.symbol).filter((symbol) => ["NASDAQ:INTC", "NYSE:TSM"].includes(symbol))
};
`;

  vm.runInNewContext(`${appSource}\n${smokeCode}`, sandbox, {
    filename: "app.js",
    timeout: 10000
  });

  return sandbox.__smokeImportResult;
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
      confirm() {
        return true;
      },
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
