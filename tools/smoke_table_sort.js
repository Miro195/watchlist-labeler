#!/usr/bin/env node

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.resolve(__dirname, "..");
const appPath = path.join(root, "app.js");

function main() {
  const result = runTableSortSmoke();
  console.log(JSON.stringify(result, null, 2));
  console.log("\nOK: table sort orders filtered symbols by input, ticker, name and score.");
}

function runTableSortSmoke() {
  const appSource = fs.readFileSync(appPath, "utf8").replace(/\ninit\(\);\n/, "\n// init skipped by smoke_table_sort.js\n");
  const sandbox = createSandbox();
  const smokeCode = `
setSymbols(parseSymbols("NASDAQ:NVDA,NASDAQ:AMD,NASDAQ:INTC"), DEFAULT_DATASET_NAME, { saveSymbols: false });
labelsBySymbol = {
  "NASDAQ:NVDA": { labels: [{ name: "gpu", score: 4 }], confidence: 4, notes: "" },
  "NASDAQ:AMD": { labels: [{ name: "cpu", score: 2 }], confidence: 3, notes: "" },
  "NASDAQ:INTC": { labels: [{ name: "cpu", score: 3 }], confidence: 3, notes: "" }
};
customCompanyNames = {
  "NASDAQ:NVDA": "Nvidia",
  "NASDAQ:AMD": "Advanced Micro Devices",
  "NASDAQ:INTC": "Intel"
};

function __tickers() {
  return getFilteredSymbols().map((row) => row.ticker);
}

tableSort = { key: "input", direction: "asc" };
const __inputAsc = __tickers();
if (__inputAsc.join(",") !== "NVDA,AMD,INTC") {
  throw new Error("Input asc mismatch: " + __inputAsc.join(","));
}

tableSort = { key: "input", direction: "desc" };
const __inputDesc = __tickers();
if (__inputDesc.join(",") !== "INTC,AMD,NVDA") {
  throw new Error("Input desc mismatch: " + __inputDesc.join(","));
}

tableSort = { key: "ticker", direction: "asc" };
const __tickerAsc = __tickers();
if (__tickerAsc.join(",") !== "AMD,INTC,NVDA") {
  throw new Error("Ticker asc mismatch: " + __tickerAsc.join(","));
}

tableSort = { key: "name", direction: "asc" };
const __nameAsc = __tickers();
if (__nameAsc.join(",") !== "AMD,INTC,NVDA") {
  throw new Error("Name asc mismatch: " + __nameAsc.join(","));
}

tableSort = { key: "score", direction: "desc" };
const __scoreDesc = __tickers();
if (__scoreDesc.join(",") !== "NVDA,INTC,AMD") {
  throw new Error("Score desc mismatch: " + __scoreDesc.join(","));
}

els.tableSortSelect.value = "score";
tableSort = { key: "input", direction: "asc" };
setTableSortKey();
if (tableSort.key !== "score" || tableSort.direction !== "desc") {
  throw new Error("Score sort did not default to descending.");
}
if (!localStorage.getItem(TABLE_SORT_STORAGE_KEY)?.includes('"score"')) {
  throw new Error("Table sort was not persisted.");
}

globalThis.__tableSortSmokeResult = {
  inputAsc: __inputAsc,
  inputDesc: __inputDesc,
  tickerAsc: __tickerAsc,
  nameAsc: __nameAsc,
  scoreDesc: __scoreDesc,
  persistedSort: localStorage.getItem(TABLE_SORT_STORAGE_KEY)
};
`;

  vm.runInNewContext(`${appSource}\n${smokeCode}`, sandbox, {
    filename: "app.js",
    timeout: 10000
  });

  return sandbox.__tableSortSmokeResult;
}

function createSandbox() {
  const storage = new Map();
  const elementMap = new Map();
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
