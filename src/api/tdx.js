// ---------------------------------------------------------------------------
// TDX 連線層：token 快取、429 重試、回應快取、重複請求合併
// ---------------------------------------------------------------------------
export const BASE = "https://tdx.transportdata.tw/api/tourism/service/odata/V2/Tourism";

// ---------------------------------------------------------------------------
// 連線層：token 快取、429 重試、回應快取、重複請求合併
// TDX 限制：每月約 3000 次、每分鐘約 5 次，所以能不打就不打
// ---------------------------------------------------------------------------
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const store = {
  get: (k) => {
    try {
      return JSON.parse(localStorage.getItem(k));
    } catch (e) {
      return null;
    }
  },
  set: (k, v) => {
    try {
      localStorage.setItem(k, JSON.stringify(v));
      return true;
    } catch (e) {
      return false; // 容量不足或無痕模式
    }
  },
};

// API 驗證：token 有效期約 24 小時，存在記憶體與 localStorage，避免每次查詢都重新驗證
const TOKEN_KEY = "tg_token";
let tokenPromise = null;
const requestToken = async () => {
  const AppID = process.env.VUE_APP_TDX_ID;
  const AppSecret = process.env.VUE_APP_TDX_Secret;
  const url =
    "https://tdx.transportdata.tw/auth/realms/TDXConnect/protocol/openid-connect/token";
  const res = await fetch(url, {
    body: `grant_type=client_credentials&client_id=${AppID}&client_secret=${AppSecret}`,
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    method: "POST",
  });
  const json = await res.json();
  if (!json.access_token) throw new Error("TDX 驗證失敗，請檢查金鑰");
  const token = {
    value: json.access_token,
    // 提前 5 分鐘視為過期
    expireAt: Date.now() + ((json.expires_in || 3600) - 300) * 1000,
  };
  store.set(TOKEN_KEY, token);
  return token;
};
const getAuth = () => {
  if (!tokenPromise) {
    const saved = store.get(TOKEN_KEY);
    tokenPromise =
      saved && saved.expireAt > Date.now()
        ? Promise.resolve(saved)
        : requestToken();
    // 失敗時清除，下次才能重試
    tokenPromise.catch(() => (tokenPromise = null));
  }
  return tokenPromise.then((t) => ({ Authorization: "Bearer " + t.value }));
};
const clearToken = () => {
  tokenPromise = null;
  localStorage.removeItem(TOKEN_KEY);
};

// 主動限流：TDX 每分鐘最多 5 次，超過會回 429。
// 所有請求依序排隊，近 60 秒內已達上限就等到有空位再送；
// 送出時間存在 localStorage，重新整理或開多個分頁也會一起計算。
const CALLS_KEY = "tg_calls";
const MAX_CALLS = 5;
const WINDOW = 60 * 1000;
let gate = Promise.resolve();
const acquire = () => {
  const turn = gate.then(async () => {
    for (;;) {
      const now = Date.now();
      const calls = (store.get(CALLS_KEY) || []).filter((t) => now - t < WINDOW);
      if (calls.length < MAX_CALLS) {
        calls.push(now);
        store.set(CALLS_KEY, calls);
        return;
      }
      await sleep(WINDOW - (now - calls[0]) + 200);
    }
  });
  gate = turn.catch(() => {}); // 前一個失敗不影響後面排隊的請求
  return turn;
};

// 發送請求：遇到 429（限流）等待後重試，401（token 失效）重新驗證後重試
const request = async (url, retry = 2) => {
  const headers = await getAuth();
  await acquire();
  const res = await fetch(url, { headers });
  if (res.status === 401 && retry > 0) {
    clearToken();
    return request(url, retry - 1);
  }
  if (res.status === 429 && retry > 0) {
    // 沒有 Retry-After 時等 30 秒（TDX 的限流視窗約 1 分鐘）
    const wait = parseInt(res.headers.get("Retry-After")) || 30;
    await sleep(wait * 1000);
    return request(url, retry - 1);
  }
  if (!res.ok) {
    const err = new Error("TDX API 錯誤 " + res.status);
    err.status = res.status;
    throw err;
  }
  return res.json();
};

// 回應快取（localStorage）：相同查詢在有效期間內不再呼叫 API
const CACHE_PREFIX = "tg_cache3:"; // 資料格式改變時調整版本號
export const LIST_TTL = 3 * 3600 * 1000; // 列表 3 小時
export const DETAIL_TTL = 12 * 3600 * 1000; // 單筆資料 12 小時
const cacheKeys = () =>
  Object.keys(localStorage).filter((k) => k.startsWith(CACHE_PREFIX));
const purgeCache = (all) =>
  cacheKeys().forEach((k) => {
    const item = store.get(k);
    if (all || !item || Date.now() - item.t > item.ttl)
      localStorage.removeItem(k);
  });
const readCache = (key) => {
  const item = store.get(CACHE_PREFIX + key);
  if (!item) return null;
  if (Date.now() - item.t > item.ttl) {
    localStorage.removeItem(CACHE_PREFIX + key);
    return null;
  }
  return item.data;
};
const writeCache = (key, data, ttl) => {
  const item = { t: Date.now(), ttl, data };
  if (store.set(CACHE_PREFIX + key, item)) return;
  // 容量不足：先清過期的，還是不夠就全部清掉再試一次
  purgeCache(false);
  if (!store.set(CACHE_PREFIX + key, item)) {
    purgeCache(true);
    store.set(CACHE_PREFIX + key, item);
  }
};
try {
  Object.keys(localStorage)
    .filter((k) => /^tg_cache[12]?:/.test(k)) // 舊版格式的快取
    .forEach((k) => localStorage.removeItem(k));
  purgeCache(false); // 載入時順便清掉過期的快取
} catch (e) {
  // localStorage 無法使用時忽略
}

// 取出回應中的資料陣列；格式不對（例如被限流的錯誤訊息）就丟錯，避免把空資料存進快取
export const listOf = (json) => {
  if (Array.isArray(json)) return json;
  if (json && Array.isArray(json.value)) return json.value;
  throw new Error("TDX 回應格式不正確");
};

// 同一個查詢同時被呼叫多次時，只會真的送出一次
const inflight = new Map();
export const cachedRequest = (url, ttl, transform) => {
  const key = url.replace(BASE, "");
  const hit = readCache(key);
  if (hit) return Promise.resolve(hit);
  if (inflight.has(key)) return inflight.get(key);
  const promise = request(url)
    .then(transform)
    .then((data) => {
      writeCache(key, data, ttl);
      return data;
    })
    .finally(() => inflight.delete(key));
  inflight.set(key, promise);
  return promise;
};
