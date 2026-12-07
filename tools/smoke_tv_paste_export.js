#!/usr/bin/env node

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { validateTradingViewText } = require("./validate_tradingview_txt");

const root = path.resolve(__dirname, "..");
const appPath = path.join(root, "app.js");

async function main() {
  const result = await runTvPasteSmoke();
  assertValidTvText(result.selectedClipboard, "selected clipboard");
  assertValidTvText(result.selectedTxt.content, "selected TXT");
  assertValidTvText(result.bestFilteredClipboard, "best filtered clipboard");
  assertValidTvText(result.bestSelectedClipboard, "best selected clipboard");
  assertValidTvText(result.filteredClipboard, "filtered clipboard");
  assertValidTvText(result.filteredTxt.content, "filtered TXT");
  console.log(JSON.stringify(result, null, 2));
  console.log("\nOK: TradingView paste export copies and downloads selected and filtered symbol lines.");
}

function assertValidTvText(content, label) {
  const result = validateTradingViewText(content);
  if (!result.valid) {
    throw new Error(`${label} is not valid TradingView TXT: invalid=${result.invalidTokens.join(",")} duplicates=${result.duplicateSymbols.join(",")}`);
  }
}

async function runTvPasteSmoke() {
  const appSource = fs.readFileSync(appPath, "utf8").replace(/\ninit\(\);\n/, "\n// init skipped by smoke_tv_paste_export.js\n");
const sandbox = createSandbox();
  const smokeCode = `
download = (filename, content, type) => {
  globalThis.__downloads.push({ filename, content, type });
};
setSymbols(parseSymbols("NASDAQ:NVDA,NASDAQ:AMD,NASDAQ:INTC,NYSE:TSM"), DEFAULT_DATASET_NAME, { saveSymbols: false });
checkedExportSymbols = new Set(["NASDAQ:AMD", "NYSE:TSM"]);
showSelectedOnly = true;
const __selectedView = getFilteredSymbols().map((row) => row.symbol);
if (JSON.stringify(__selectedView) !== JSON.stringify(["NASDAQ:AMD", "NYSE:TSM"])) {
  throw new Error("Show selected view mismatch: " + __selectedView.join(","));
}
toggleShowSelectedOnly();
if (showSelectedOnly !== false) throw new Error("Show selected toggle did not turn off.");
await copySelectedTradingViewLine();
const __selectedClipboard = globalThis.__clipboardText;
if (__selectedClipboard !== "NASDAQ:AMD,NYSE:TSM") {
  throw new Error("Selected clipboard line mismatch: " + __selectedClipboard);
}
exportSelectedTradingViewTxt();
if (!globalThis.__downloads.length) throw new Error("Selected TXT export did not download.");
const __selectedDownload = globalThis.__downloads[0];
if (__selectedDownload.content !== "NASDAQ:AMD,NYSE:TSM") {
  throw new Error("Selected TXT content mismatch: " + __selectedDownload.content);
}
if (!__selectedDownload.filename.includes("selected-2.txt")) {
  throw new Error("Selected TXT filename mismatch: " + __selectedDownload.filename);
}
includeFilterLabels = new Set(["cpu"]);
excludeFilterLabels.clear();
dashboardMode = null;
filterMode = "AND";
syncQueryFromFilters();
checkedExportSymbols.clear();
await copyBestTradingViewLine();
const __bestFilteredClipboard = globalThis.__clipboardText;
if (__bestFilteredClipboard !== "NASDAQ:AMD,NASDAQ:INTC") {
  throw new Error("Best clipboard fallback should copy filtered rows: " + __bestFilteredClipboard);
}
toggleAllShownRowsFromHeader({ target: { checked: true } });
const __headerSelected = [...checkedExportSymbols].sort();
if (JSON.stringify(__headerSelected) !== JSON.stringify(["NASDAQ:AMD", "NASDAQ:INTC"])) {
  throw new Error("Header select-all mismatch: " + __headerSelected.join(","));
}
await copyBestTradingViewLine();
const __bestSelectedClipboard = globalThis.__clipboardText;
if (__bestSelectedClipboard !== "NASDAQ:AMD,NASDAQ:INTC") {
  throw new Error("Best clipboard selected mismatch: " + __bestSelectedClipboard);
}
toggleAllShownRowsFromHeader({ target: { checked: false } });
if (checkedExportSymbols.size !== 0) {
  throw new Error("Header deselect-all did not clear filtered selection.");
}
await copyFilteredTradingViewLine();
const __filteredClipboard = globalThis.__clipboardText;
if (__filteredClipboard !== "NASDAQ:AMD,NASDAQ:INTC") {
  throw new Error("Filtered clipboard line mismatch: " + __filteredClipboard);
}
exportFilteredTradingViewTxt();
if (globalThis.__downloads.length !== 2) throw new Error("Filtered TXT export did not download.");
const __filteredDownload = globalThis.__downloads[1];
if (__filteredDownload.content !== "NASDAQ:AMD,NASDAQ:INTC") {
  throw new Error("Filtered TXT content mismatch: " + __filteredDownload.content);
}
if (!__filteredDownload.filename.includes("filtered-2.txt")) {
  throw new Error("Filtered TXT filename mismatch: " + __filteredDownload.filename);
}
globalThis.__smokeTvPasteResult = {
  selectedClipboard: __selectedClipboard,
  selectedTxt: __selectedDownload,
  selectedView: __selectedView,
  bestFilteredClipboard: __bestFilteredClipboard,
  bestSelectedClipboard: __bestSelectedClipboard,
  filteredClipboard: __filteredClipboard,
  filteredTxt: __filteredDownload,
  selectedCount: checkedExportSymbols.size,
  filteredCount: getFilteredSymbols().length
};
`;

  await vm.runInNewContext(`(async () => {\n${appSource}\n${smokeCode}\n})()`, sandbox, {
    filename: "app.js",
    timeout: 10000
  });

  return sandbox.__smokeTvPasteResult;
}

function createSandbox() {
  const storage = new Map();
  const elementMap = new Map();
  const documentBody = createMockElement();

  const sandbox = {
    __clipboardText: "",
    __downloads: [],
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
      querySelector(selector) {
        if (!elementMap.has(selector)) elementMap.set(selector, createMockElement());
        return elementMap.get(selector);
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

  sandbox.navigator.clipboard = {
    async writeText(text) {
      sandbox.__clipboardText = text;
    }
  };

  return sandbox;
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

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
