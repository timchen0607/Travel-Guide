// ---------------------------------------------------------------------------
// 觀光資訊資料庫 V2（觀光資料標準 V2.1）
// 舊版 /api/basic/v2/Tourism/{ScenicSpot,Restaurant,Hotel,Activity} 已下架，
// 新版端點為 /api/tourism/service/odata/V2/Tourism/{Attraction,Restaurant,Hotel,Event}
// 為了不動到畫面元件，這裡把 V2 資料轉換成舊版欄位格式（ScenicSpotID、Picture…）
// ---------------------------------------------------------------------------
const BASE = "https://tdx.transportdata.tw/api/tourism/service/odata/V2/Tourism";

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

// 發送請求：遇到 429（限流）等待後重試，401（token 失效）重新驗證後重試
const request = async (url, retry = 2) => {
  const res = await fetch(url, { headers: await getAuth() });
  if (res.status === 401 && retry > 0) {
    clearToken();
    return request(url, retry - 1);
  }
  if (res.status === 429 && retry > 0) {
    const wait = parseInt(res.headers.get("Retry-After")) || 15;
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
const CACHE_PREFIX = "tg_cache2:"; // 資料格式改變時調整版本號
const LIST_TTL = 3 * 3600 * 1000; // 列表 3 小時
const DETAIL_TTL = 12 * 3600 * 1000; // 單筆資料 12 小時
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
    .filter((k) => k.startsWith("tg_cache:")) // 舊版快取
    .forEach((k) => localStorage.removeItem(k));
  purgeCache(false); // 載入時順便清掉過期的快取
} catch (e) {
  // localStorage 無法使用時忽略
}

// 同一個查詢同時被呼叫多次時，只會真的送出一次
const inflight = new Map();
const cachedRequest = (url, ttl, transform) => {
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

const perPage = 18; // 每頁顯示筆數

// 畫面使用的 mode => V2 端點名稱
const v2Name = {
  ScenicSpot: "Attraction",
  Restaurant: "Restaurant",
  Hotel: "Hotel",
  Activity: "Event",
};
// V2 唯一識別碼前綴 => mode
const idPrefix = {
  Attraction: "ScenicSpot",
  Restaurant: "Restaurant",
  Hotel: "Hotel",
  Event: "Activity",
};
// lib.js 的城市代號 => V2 資料的縣市名稱
const cityName = {
  Taipei: "臺北市",
  NewTaipei: "新北市",
  Keelung: "基隆市",
  Taoyuan: "桃園市",
  Hsinchu: "新竹市",
  HsinchuCounty: "新竹縣",
  YilanCounty: "宜蘭縣",
  MiaoliCounty: "苗栗縣",
  Taichung: "臺中市",
  ChanghuaCounty: "彰化縣",
  NantouCounty: "南投縣",
  YunlinCounty: "雲林縣",
  Chiayi: "嘉義市",
  ChiayiCounty: "嘉義縣",
  Tainan: "臺南市",
  Kaohsiung: "高雄市",
  PingtungCounty: "屏東縣",
  PenghuCounty: "澎湖縣",
  HualienCounty: "花蓮縣",
  TaitungCounty: "臺東縣",
  KinmenCounty: "金門縣",
  LienchiangCounty: "連江縣",
};
// 代碼表（觀光資料標準 V2.1 附錄二）
const classLabels = {
  ScenicSpot: {
    1: "文化類", 2: "生態類", 3: "文化資產類", 4: "宗教廟宇類", 5: "藝術類",
    6: "商圈商店類", 7: "國家公園類", 8: "國家風景區類", 9: "休閒農業類",
    10: "溫泉類", 11: "自然風景類", 12: "遊憩類", 13: "體育健身類",
    14: "觀光工廠類", 15: "都會公園類", 16: "森林遊樂區類", 17: "平地森林園區類",
    18: "國家自然公園類", 19: "公園綠地類", 20: "觀光遊樂業類", 21: "原住民文化類",
    22: "客家文化類", 23: "交通場站類", 24: "水域環境類", 25: "藝文場館類",
    26: "生態場館類", 27: "娛樂場館類", 254: "其他",
  },
  Restaurant: {
    1: "台灣小吃/台菜", 2: "中式料理", 3: "港式料理", 4: "日式料理", 5: "韓式料理",
    96: "南亞料理", 97: "東南亞料理", 98: "美式/歐式料理", 99: "其他異國料理",
    100: "夜市小吃", 101: "甜點冰品", 102: "麵包糕點", 103: "非酒精飲品",
    104: "酒類飲品", 105: "燒烤/鐵板燒", 106: "火鍋", 107: "海鮮", 108: "牛排",
    109: "速食", 110: "連鎖餐飲", 111: "吃到飽", 112: "便當/自助餐", 113: "牛肉麵",
    114: "粥品", 115: "地方特產", 116: "伴手禮/禮盒", 200: "純素飲食",
    201: "素食飲食", 202: "清真飲食", 203: "無麩質飲食", 204: "健康飲食", 254: "其他",
  },
  Hotel: { 1: "國際觀光旅館", 2: "一般觀光旅館", 3: "一般旅館", 4: "民宿", 9: "其他" },
  Activity: {
    1: "節慶活動", 2: "藝文活動", 3: "年度活動", 4: "遊憩活動", 5: "地方社區型活動",
    9: "其他活動", 101: "傳統民俗型", 102: "宗教信仰型", 103: "原住民文化型",
    104: "客家文化型", 105: "藝文慶典活動", 106: "生態體驗型", 107: "地方特產型",
    108: "娛樂型活動", 109: "體育賽會活動", 110: "商貿會展型", 201: "音樂",
    202: "戲劇", 203: "舞蹈", 204: "親子", 205: "獨立音樂", 206: "展覽",
    207: "講座", 208: "電影", 209: "綜藝", 210: "競賽", 211: "徵選",
    212: "演唱會", 213: "研習課程", 214: "閱讀", 215: "其他藝文活動",
  },
};
const classField = {
  ScenicSpot: "AttractionClasses",
  Restaurant: "CuisineClasses",
  Hotel: "HotelClasses",
  Activity: "EventClasses",
};

const odataStr = (str) => String(str).replace(/'/g, "''");

// 將 V2 資料轉換為畫面使用的舊版格式
const normalize = (mode, v2) => {
  const name = v2Name[mode];
  const pic = {};
  (v2.Images || [])
    .filter((img) => img && img.URL)
    .slice(0, 3)
    .forEach((img, i) => {
      pic["PictureUrl" + (i + 1)] = img.URL;
      pic["PictureDescription" + (i + 1)] = img.Name || img.Description || "";
    });
  const addr = v2.PostalAddress || {};
  const tel = (v2.Telephones || [])[0];
  const labels = (v2[classField[mode]] || [])
    .map((c) => classLabels[mode][c])
    .filter(Boolean);
  const item = {
    [mode + "ID"]: v2[name + "ID"],
    [mode + "Name"]: v2[name + "Name"],
    Description: v2.Description || "",
    Picture: pic, // 沒有圖片時為空物件，畫面會顯示替代底圖
    Address: [addr.City, addr.Town, addr.StreetAddress]
      .filter(Boolean)
      .join(""),
    City: addr.City || "",
    Phone: tel && tel.Tel ? tel.Tel + (tel.Ext ? "#" + tel.Ext : "") : "",
    WebsiteUrl: v2.WebsiteUrl || "",
    TravelInfo: v2.TrafficInfo || "",
    ParkingInfo: v2.ParkingInfo || "",
    Position: { PositionLat: v2.PositionLat, PositionLon: v2.PositionLon },
    Class1: labels[0] || "",
    Class2: labels[1] || "",
    Class3: labels[2] || "",
    Remarks: v2.Remarks || "",
  };
  if (mode === "ScenicSpot") {
    item.OpenTime = v2.ServiceTimeInfo || "";
    item.TicketInfo = v2.FeeInfo || "";
  }
  if (mode === "Restaurant") item.OpenTime = v2.ServiceTimeInfo || "";
  if (mode === "Hotel") {
    item.TicketInfo =
      v2.LowestPrice && v2.CeilingPrice
        ? `參考房價 ${v2.LowestPrice} ~ ${v2.CeilingPrice} 元`
        : "";
  }
  if (mode === "Activity") {
    item.StartTime = v2.StartDateTime || "";
    item.EndTime = v2.EndDateTime || "";
    item.TicketInfo = v2.FeeInfo || "";
    item.Cycle = v2.Remarks || "";
    item.Participant = v2.Participant || "";
    const org = (v2.Organizations || []).find((o) => o.Class === "Organizer");
    item.Organizer = org ? org.Name : "";
  }
  return item;
};

// 取得今天日期（台北時間，格式 yyyy-MM-dd）
const today = () =>
  new Date(Date.now() + 8 * 3600 * 1000).toISOString().split("T")[0];

// 共用查詢：回傳 { items: 轉換後的資料, count: API 實際回傳筆數 }
// 注意：V2 的 $select 只要包含 Images／PostalAddress 等巢狀欄位就會回 500，所以不使用 $select
// 列表卡片用不到的長文字欄位不放進快取，節省 localStorage 容量
const listHeavyFields = [
  "Description",
  "TravelInfo",
  "ParkingInfo",
  "Remarks",
  "Cycle",
  "Participant",
];
const query = (mode, { filter, page, top = perPage }) => {
  const name = v2Name[mode];
  const params = [`$top=${top}`, `$skip=${(page - 1) * top}`];
  if (filter.length) params.push(`$filter=${filter.join(" and ")}`);
  const url = `${BASE}/${name}?${params.join("&")}`;
  return cachedRequest(url, LIST_TTL, (json) => {
    const list = Array.isArray(json) ? json : json.value || [];
    return {
      count: list.length,
      items: list.map((v) => {
          const item = normalize(mode, v);
          listHeavyFields.forEach((k) => delete item[k]);
          return item;
        }),
    };
  });
};

// 活動只顯示尚未結束的
const baseFilter = (mode) =>
  mode === "Activity" ? [`EndDateTime ge ${today()}`] : [];

// 抓取 景點/餐飲/旅宿/活動 相關資料
// 回傳 { items, count }，count === perPage 代表可能還有下一頁
const getTravelInfo = (
  mode,
  city,
  page = 1,
  keyword = null,
  strict = false
) => {
  const name = v2Name[mode];
  const filter = baseFilter(mode);
  if (city !== "Taiwan" && cityName[city])
    filter.push(`PostalAddress/City eq '${cityName[city]}'`);
  if (keyword) {
    const conds = [];
    keyword.split(",").forEach((k) => {
      k = odataStr(k);
      conds.push(`contains(${name}Name,'${k}')`);
      if (!strict) {
        conds.push(`contains(Description,'${k}')`);
        conds.push(`contains(PostalAddress/StreetAddress,'${k}')`);
      }
    });
    filter.push(`(${conds.join(" or ")})`);
  }
  return query(mode, { filter, page });
};

// 抓取 景點/餐飲/旅宿/活動 鄰近相關資料（以座標範圍框選，約 ±10 公里）
const getNearbyInfo = (mode, lat, lon, page = 1) => {
  const d = 0.1;
  lat = parseFloat(lat);
  lon = parseFloat(lon);
  const filter = baseFilter(mode).concat([
    `PositionLat ge ${(lat - d).toFixed(5)}`,
    `PositionLat le ${(lat + d).toFixed(5)}`,
    `PositionLon ge ${(lon - d).toFixed(5)}`,
    `PositionLon le ${(lon + d).toFixed(5)}`,
  ]);
  return query(mode, { filter, page }).then((r) => {
    // 依距離由近到遠排序
    const dist = (i) =>
      (i.Position.PositionLat - lat) ** 2 + (i.Position.PositionLon - lon) ** 2;
    r.items.sort((a, b) => dist(a) - dist(b));
    return r;
  });
};

// 取得單筆資料
const getDetail = async (ID) => {
  const mode = getMode(ID, true);
  if (!mode) throw new Error();
  const name = v2Name[mode];
  const url = `${BASE}/${name}?$top=1&$filter=${name}ID eq '${odataStr(ID)}'`;
  const data = { ...(await cachedRequest(url, DETAIL_TTL, (json) => {
    const list = Array.isArray(json) ? json : json.value || [];
    if (list.length === 0) throw new Error();
    return normalize(mode, list[0]);
  })) };
  data.modeName = getMode(ID);
  ["Description", "TravelInfo"].forEach((key) => {
    if (data[key]) data[key] = data[key].split("。").join("。\n\n");
  });
  // 交通資訊以「［開車前往］」「［大眾運輸］」分段顯示
  if (data.TravelInfo) data.TravelInfo = data.TravelInfo.replace(/［/g, "\n\n［");
  if (data.ParkingInfo) data.ParkingInfo = data.ParkingInfo + "\n\n";
  if (data.StartTime) data.StartTime = data.StartTime.split("T")[0];
  if (data.EndTime) data.EndTime = data.EndTime.split("T")[0];
  if (data.StartTime && data.StartTime === data.EndTime)
    data.Date = data.EndTime;
  data.getMode = mode;
  return data;
};

// 偵測顯示模式（V2 唯一識別碼格式：Attraction_{機關代碼}_{流水號}）
const getMode = (ID, en) => {
  const mode = idPrefix[String(ID).split("_")[0]];
  if (!mode) return undefined;
  if (en) return mode;
  return { ScenicSpot: "景點", Activity: "活動", Restaurant: "餐飲", Hotel: "旅宿" }[
    mode
  ];
};

// 以字串產生固定的亂數（同樣的 seed 每次得到同樣的序列）
const seededRandom = (seed) => {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
};

// 資料篩選功能：隨機挑出 count 筆；有給 seed 時，相同 seed 會挑出相同結果
const dataFilter = (arr, count = 4, seed = null) => {
  return new Promise((resolve) => {
    arr = [...arr]; // 不改動原始陣列
    const random = seed ? seededRandom(seed) : Math.random;
    const result = [];
    for (let i = 0; i < count; i++) {
      if (!arr.length) break;
      const idx = Math.floor(random() * arr.length);
      result.push(arr[idx]);
      arr.splice(idx, 1);
    }
    resolve(result);
  });
};

//  整理雜亂資料
const dataRegular = (arr) => {
  return new Promise((resolve) => {
    arr.forEach((item) => {
      if (item.StartTime) item.StartTime = item.StartTime.split("T")[0];
      if (item.EndTime) item.EndTime = item.EndTime.split("T")[0];
      if (item.StartTime === item.EndTime) item.Date = item.EndTime;
    });
    resolve(arr);
  });
};

export {
  getTravelInfo,
  getNearbyInfo,
  getDetail,
  getMode,
  dataFilter,
  dataRegular,
};
