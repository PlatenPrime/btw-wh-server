import { isHttpRateLimited } from "./detectClientRateLimit.js";
import { isAirListingPayload } from "./parseAirListing.js";

const mainFrameStatusByTab = new Map();

chrome.webRequest.onCompleted.addListener(
  (details) => {
    if (details.tabId >= 0 && details.type === "main_frame") {
      mainFrameStatusByTab.set(details.tabId, details.statusCode);
    }
  },
  {
    urls: ["https://airballoons.com.ua/*", "https://balun.com.ua/*", "https://dojdevik.com.ua/*"],
  },
);

const KONKS = ["air", "balun", "dojdevik"];
const STORAGE_KEYS = {
  apiBase: "apiBase",
  jwt: "jwt",
  skuMinMs: "skuMinMs",
  skuMaxMs: "skuMaxMs",
  pageMinMs: "pageMinMs",
  pageMaxMs: "pageMaxMs",
  groupMinMs: "groupMinMs",
  groupMaxMs: "groupMaxMs",
};

const DEFAULTS = {
  skuMinMs: 2000,
  skuMaxMs: 5000,
  pageMinMs: 2000,
  pageMaxMs: 4000,
  groupMinMs: 10000,
  groupMaxMs: 20000,
};

const RATE_LIMIT_PAUSE_MIN_MS = 15 * 60 * 1000;
const RATE_LIMIT_PAUSE_MAX_MS = 30 * 60 * 1000;

let running = false;
let stopRequested = false;

function jitter(minMs, maxMs) {
  const lo = Number(minMs);
  const hi = Number(maxMs);
  if (!Number.isFinite(lo) || !Number.isFinite(hi) || hi <= lo) {
    return Math.max(0, lo || 0);
  }
  return lo + Math.floor(Math.random() * (hi - lo + 1));
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalizeApiBase(raw) {
  return String(raw || "")
    .trim()
    .replace(/\/+$/, "");
}

function apiUrl(apiBase, path) {
  return `${normalizeApiBase(apiBase)}${path}`;
}

async function getSettings() {
  return chrome.storage.local.get({
    [STORAGE_KEYS.apiBase]: "",
    [STORAGE_KEYS.jwt]: "",
    [STORAGE_KEYS.skuMinMs]: DEFAULTS.skuMinMs,
    [STORAGE_KEYS.skuMaxMs]: DEFAULTS.skuMaxMs,
    [STORAGE_KEYS.pageMinMs]: DEFAULTS.pageMinMs,
    [STORAGE_KEYS.pageMaxMs]: DEFAULTS.pageMaxMs,
    [STORAGE_KEYS.groupMinMs]: DEFAULTS.groupMinMs,
    [STORAGE_KEYS.groupMaxMs]: DEFAULTS.groupMaxMs,
  });
}

function log(payload) {
  chrome.runtime.sendMessage({ type: "LOG", payload }).catch(() => {});
}

async function apiFetch(apiBase, jwt, path, options) {
  const res = await fetch(apiUrl(apiBase, path), {
    ...options,
    headers: {
      Authorization: `Bearer ${jwt}`,
      "Content-Type": "application/json",
      ...(options && options.headers),
    },
  });
  const body = await res.json().catch(() => ({}));
  return { res, body };
}

function waitTabComplete(tabId) {
  return new Promise((resolve) => {
    const listener = (id, info) => {
      if (id === tabId && info.status === "complete") {
        chrome.tabs.onUpdated.removeListener(listener);
        resolve();
      }
    };
    chrome.tabs.onUpdated.addListener(listener);
  });
}

async function openOrNavigate(tabId, url) {
  if (tabId == null) {
    const tab = await chrome.tabs.create({ url, active: false });
    if (tab.status !== "complete") {
      await waitTabComplete(tab.id);
    }
    await delay(800);
    return tab.id;
  }
  const done = waitTabComplete(tabId);
  await chrome.tabs.update(tabId, { url });
  await done;
  await delay(800);
  return tabId;
}

function tabLooksRateLimited(tabId, payload) {
  if (payload && payload.rateLimited) {
    return true;
  }
  return isHttpRateLimited(mainFrameStatusByTab.get(tabId));
}

async function sendTabMessage(tabId, message, attempts = 8) {
  let lastError = "no response";
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      const response = await chrome.tabs.sendMessage(tabId, message);
      if (response) {
        return response;
      }
      lastError = "empty response";
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
    await delay(400);
  }
  throw new Error(`Tab message failed: ${lastError}`);
}

async function pauseOnRateLimit() {
  const waitMs = jitter(RATE_LIMIT_PAUSE_MIN_MS, RATE_LIMIT_PAUSE_MAX_MS);
  log({
    level: "warn",
    message: `429, пауза ${Math.round(waitMs / 60000)} мин, потом тот же SKU`,
  });
  const started = Date.now();
  while (!stopRequested && Date.now() - started < waitMs) {
    await delay(1000);
  }
}

function selectedKonks(konkName) {
  const raw = String(konkName || "all")
    .trim()
    .toLowerCase();
  if (raw === "all") {
    return [...KONKS];
  }
  return KONKS.includes(raw) ? [raw] : [];
}

async function scrapeSku(tabId, konkName) {
  if (konkName === "air") {
    return sendTabMessage(tabId, { type: "GET_PRODUCT_HTML" });
  }
  return sendTabMessage(tabId, { type: "SCRAPE_PROM_PRODUCT" }, 12);
}

async function runCompensation(konkName) {
  if (running) {
    log({ level: "warn", message: "Уже запущено" });
    return;
  }
  const settings = await getSettings();
  const apiBase = normalizeApiBase(settings[STORAGE_KEYS.apiBase]);
  const jwt = String(settings[STORAGE_KEYS.jwt] || "").trim();
  const konks = selectedKonks(konkName);
  if (!apiBase || !jwt) {
    log({ level: "error", message: "Заполни API origin и JWT" });
    return;
  }
  if (konks.length === 0) {
    log({ level: "error", message: "Неизвестный konk" });
    return;
  }

  running = true;
  stopRequested = false;
  log({ level: "info", message: `Компенсация: ${konks.join(", ")}` });

  try {
    for (const konk of konks) {
      if (stopRequested) break;
      const { res, body } = await apiFetch(apiBase, jwt, `/api/sku-slices/client/${konk}/pending`, {
        method: "GET",
      });
      if (!res.ok) {
        log({
          level: "error",
          message: `${konk} pending ${res.status}: ${body.message || JSON.stringify(body)}`,
        });
        continue;
      }
      const items = Array.isArray(body.data && body.data.items) ? body.data.items : [];
      log({ level: "info", message: `${konk}: pending ${items.length}` });

      let tabId = null;
      try {
        for (let i = 0; i < items.length; i += 1) {
          if (stopRequested) break;
          const item = items[i];
          log({
            level: "info",
            message: `${konk} [${i + 1}/${items.length}] ${item.title || item.productId}`,
          });

          let saved = false;
          while (!saved && !stopRequested) {
            tabId = await openOrNavigate(tabId, item.url);
            if (tabLooksRateLimited(tabId, null)) {
              await pauseOnRateLimit();
              continue;
            }
            const scraped = await scrapeSku(tabId, konk);
            if (tabLooksRateLimited(tabId, scraped)) {
              await pauseOnRateLimit();
              continue;
            }
            if (scraped.error) {
              log({ level: "error", message: `${konk} ${item.productId}: ${scraped.error}` });
              break;
            }

            const putBody = {
              sourceUrl: item.url,
              html: scraped.html,
            };
            if (scraped.cart) {
              putBody.cart = scraped.cart;
            }
            const put = await apiFetch(
              apiBase,
              jwt,
              `/api/sku-slices/client/${konk}/sku/${item.skuId}`,
              { method: "PUT", body: JSON.stringify(putBody) },
            );
            if (put.res.status === 401 || put.res.status === 403) {
              log({ level: "error", message: `auth ${put.res.status}` });
              stopRequested = true;
              break;
            }
            if (put.res.status === 429) {
              await pauseOnRateLimit();
              continue;
            }
            if (!put.res.ok) {
              log({
                level: "error",
                message: `${konk} PUT ${put.res.status} ${put.body.code || ""} ${put.body.message || ""}`,
              });
              break;
            }
            const data = put.body.data || {};
            log({
              level: "ok",
              message: `${konk} ${data.status} stock=${data.stock} price=${data.price}`,
            });
            saved = true;
          }

          if (!stopRequested && i < items.length - 1) {
            await delay(jitter(settings[STORAGE_KEYS.skuMinMs], settings[STORAGE_KEYS.skuMaxMs]));
          }
        }
      } finally {
        if (tabId != null) {
          try {
            await chrome.tabs.remove(tabId);
          } catch {
            /* closed */
          }
        }
      }
    }
    log({ level: "info", message: stopRequested ? "Остановлено" : "Компенсация готова" });
  } catch (err) {
    log({ level: "error", message: err instanceof Error ? err.message : String(err) });
  } finally {
    running = false;
    chrome.runtime.sendMessage({ type: "DONE" }).catch(() => {});
  }
}

async function fillAirPage(apiBase, jwt, konk, group, pageUrl, listing) {
  return apiFetch(apiBase, jwt, `/api/skugrs/client/${konk}/id/${group.skugrId}/fill-page`, {
    method: "POST",
    body: JSON.stringify({
      sourceUrl: group.url,
      pageUrl,
      products: listing.products,
      nextPageUrl: listing.nextPageUrl,
      hasListingMarkup: listing.hasListingMarkup,
    }),
  });
}

async function fillPromPage(apiBase, jwt, konk, group, pageUrl, listing) {
  return apiFetch(apiBase, jwt, `/api/skugrs/client/${konk}/id/${group.skugrId}/fill-page`, {
    method: "POST",
    body: JSON.stringify({
      sourceUrl: group.url,
      pageUrl,
      html: listing.html,
    }),
  });
}

async function runFill(konkName) {
  if (running) {
    log({ level: "warn", message: "Уже запущено" });
    return;
  }
  const settings = await getSettings();
  const apiBase = normalizeApiBase(settings[STORAGE_KEYS.apiBase]);
  const jwt = String(settings[STORAGE_KEYS.jwt] || "").trim();
  const konks = selectedKonks(konkName);
  if (!apiBase || !jwt) {
    log({ level: "error", message: "Заполни API origin и JWT" });
    return;
  }

  running = true;
  stopRequested = false;
  log({ level: "info", message: `Fill: ${konks.join(", ")}` });

  try {
    for (const konk of konks) {
      if (stopRequested) break;
      const { res, body } = await apiFetch(apiBase, jwt, `/api/skugrs/client/${konk}/pending`, {
        method: "GET",
      });
      if (!res.ok) {
        log({
          level: "error",
          message: `${konk} groups ${res.status}: ${body.message || ""}`,
        });
        continue;
      }
      const items = Array.isArray(body.data && body.data.items) ? body.data.items : [];
      log({ level: "info", message: `${konk}: групп ${items.length}` });

      for (let i = 0; i < items.length; i += 1) {
        if (stopRequested) break;
        const group = items[i];
        log({
          level: "info",
          message: `${konk} группа [${i + 1}/${items.length}] ${group.title}`,
        });
        let pageUrl = group.url;
        let tabId = null;
        let pageIndex = 0;
        try {
          while (pageUrl && !stopRequested) {
            pageIndex += 1;
            tabId = await openOrNavigate(tabId, pageUrl);
            if (tabLooksRateLimited(tabId, null)) {
              await pauseOnRateLimit();
              continue;
            }
            let listing;
            if (konk === "air") {
              listing = await sendTabMessage(tabId, { type: "GET_LISTING" });
              if (tabLooksRateLimited(tabId, listing)) {
                await pauseOnRateLimit();
                continue;
              }
              if (!isAirListingPayload(listing)) {
                throw new Error("empty air listing");
              }
            } else {
              listing = await sendTabMessage(tabId, { type: "GET_LISTING_HTML" });
              if (tabLooksRateLimited(tabId, listing)) {
                await pauseOnRateLimit();
                continue;
              }
              if (!listing || typeof listing.html !== "string") {
                throw new Error("empty prom listing");
              }
            }

            let result =
              konk === "air"
                ? await fillAirPage(apiBase, jwt, konk, group, pageUrl, listing)
                : await fillPromPage(apiBase, jwt, konk, group, pageUrl, listing);

            if (result.res.status === 429) {
              await pauseOnRateLimit();
              continue;
            }
            if (result.res.status === 422) {
              await delay(jitter(3000, 6000));
              tabId = await openOrNavigate(tabId, pageUrl);
              listing =
                konk === "air"
                  ? await sendTabMessage(tabId, { type: "GET_LISTING" })
                  : await sendTabMessage(tabId, { type: "GET_LISTING_HTML" });
              if (tabLooksRateLimited(tabId, listing)) {
                await pauseOnRateLimit();
                continue;
              }
              result =
                konk === "air"
                  ? await fillAirPage(apiBase, jwt, konk, group, pageUrl, listing)
                  : await fillPromPage(apiBase, jwt, konk, group, pageUrl, listing);
            }
            if (result.res.status === 401 || result.res.status === 403) {
              stopRequested = true;
              break;
            }
            if (!result.res.ok) {
              log({
                level: "error",
                message: `${konk} fill ${result.res.status} ${result.body.message || ""}`,
              });
              break;
            }
            const data = result.body.data || {};
            log({
              level: "ok",
              message: `${konk} стр.${pageIndex} products=${data.productsOnPage}`,
            });
            pageUrl = data.nextPageUrl || null;
            if (pageUrl) {
              await delay(
                jitter(settings[STORAGE_KEYS.pageMinMs], settings[STORAGE_KEYS.pageMaxMs]),
              );
            }
          }
        } finally {
          if (tabId != null) {
            try {
              await chrome.tabs.remove(tabId);
            } catch {
              /* closed */
            }
          }
        }
        if (!stopRequested && i < items.length - 1) {
          await delay(jitter(settings[STORAGE_KEYS.groupMinMs], settings[STORAGE_KEYS.groupMaxMs]));
        }
      }
    }
    log({ level: "info", message: stopRequested ? "Остановлено" : "Fill готов" });
  } catch (err) {
    log({ level: "error", message: err instanceof Error ? err.message : String(err) });
  } finally {
    running = false;
    chrome.runtime.sendMessage({ type: "DONE" }).catch(() => {});
  }
}

chrome.runtime.onMessage.addListener((message) => {
  if (message && message.type === "START_COMPENSATION") {
    runCompensation(message.konkName);
  }
  if (message && message.type === "START_FILL") {
    runFill(message.konkName);
  }
  if (message && message.type === "STOP") {
    stopRequested = true;
    log({ level: "warn", message: "Stop запрошен" });
  }
});
