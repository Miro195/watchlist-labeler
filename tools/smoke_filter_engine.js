#!/usr/bin/env node

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.resolve(__dirname, "..");
const appPath = path.join(root, "app.js");

function main() {
  const result = runFilterEngineSmoke();
  console.log(JSON.stringify(result, null, 2));
  console.log("\nOK: query and builder filters return expected symbol sets.");
}

function runFilterEngineSmoke() {
  const appSource = fs.readFileSync(appPath, "utf8").replace(/\ninit\(\);\n/, "\n// init skipped by smoke_filter_engine.js\n");
  const sandbox = createSandbox();
  const smokeCode = `
setSymbols(parseSymbols("NASDAQ:NVDA,NASDAQ:AMD,NASDAQ:INTC,NASDAQ:MSFT,NASDAQ:GOOGL,NYSE:JPM,AMEX:SPY"), DEFAULT_DATASET_NAME, { saveSymbols: false });

function __tickers() {
  return getFilteredSymbols().map((row) => row.ticker).sort();
}

els.queryInput.value = "software + cloud";
includeFilterLabels.clear();
excludeFilterLabels.clear();
dashboardMode = null;
let __softwareCloud = __tickers();
if (JSON.stringify(__softwareCloud) !== JSON.stringify(["GOOGL", "MSFT"])) {
  throw new Error("software + cloud filter mismatch: " + __softwareCloud.join(","));
}

els.queryInput.value = "gpu NOT cpu";
let __gpuWithoutCpu = __tickers();
if (JSON.stringify(__gpuWithoutCpu) !== JSON.stringify(["NVDA"])) {
  throw new Error("gpu NOT cpu filter mismatch: " + __gpuWithoutCpu.join(","));
}

els.queryInput.value = "cpu OR bank";
let __cpuOrBank = __tickers();
if (JSON.stringify(__cpuOrBank) !== JSON.stringify(["AMD", "INTC", "JPM"])) {
  throw new Error("cpu OR bank filter mismatch: " + __cpuOrBank.join(","));
}

els.queryInput.value = "";
filterMode = "AND";
includeFilterLabels = new Set(["gpu", "semiconductors"]);
excludeFilterLabels = new Set(["cpu"]);
let __builderAndExclude = __tickers();
if (JSON.stringify(__builderAndExclude) !== JSON.stringify(["NVDA"])) {
  throw new Error("builder AND/exclude mismatch: " + __builderAndExclude.join(","));
}

filterMode = "OR";
includeFilterLabels = new Set(["software", "cpu"]);
excludeFilterLabels.clear();
let __builderOr = __tickers();
if (JSON.stringify(__builderOr) !== JSON.stringify(["AMD", "GOOGL", "INTC", "MSFT"])) {
  throw new Error("builder OR mismatch: " + __builderOr.join(","));
}
renderFilteredAuditStrip(getFilteredSymbols());
const __auditStrip = els.filteredAuditStrip.innerHTML;
if (!__auditStrip.includes("<b>4</b>Shown")) {
  throw new Error("Filtered audit strip did not render shown count.");
}
if (!__auditStrip.includes("Needs review") || !__auditStrip.includes("No size")) {
  throw new Error("Filtered audit strip is missing key audit labels.");
}

globalThis.__smokeFilterEngineResult = {
  softwareCloud: __softwareCloud,
  gpuWithoutCpu: __gpuWithoutCpu,
  cpuOrBank: __cpuOrBank,
  builderAndExclude: __builderAndExclude,
  builderOr: __builderOr,
  auditStripRendered: __auditStrip.includes("Shown"),
  auditStripHasReviewAndSize: __auditStrip.includes("Needs review") && __auditStrip.includes("No size")
};
`;

  vm.runInNewContext(`${appSource}\n${smokeCode}`, sandbox, {
    filename: "app.js",
    timeout: 10000
  });

  return sandbox.__smokeFilterEngineResult;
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
