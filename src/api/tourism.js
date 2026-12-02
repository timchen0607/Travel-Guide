// ---------------------------------------------------------------------------
// 觀光資訊資料庫 V2（觀光資料標準 V2.1）
// 舊版 /api/basic/v2/Tourism/{ScenicSpot,Restaurant,Hotel,Activity} 已下架，
// 新版端點為 /api/tourism/service/odata/V2/Tourism/{Attraction,Restaurant,Hotel,Event}
// 回傳的資料維持 V2 原始格式，畫面直接使用 V2 欄位（顯示用的轉換放在 format.js）
// ---------------------------------------------------------------------------
import {
  v2Name,
  classLabels,
  classField,
  idPrefix,
  cityName,
} from "../lib.js";
import { BASE, LIST_TTL, DETAIL_TTL, cachedRequest, listOf } from "./tdx.js";

const perPage = 18; // 每頁顯示筆數

const odataStr = (str) => String(str).replace(/'/g, "''");

// 取得今天日期（台北時間，格式 yyyy-MM-dd）
const today = () =>
  new Date(Date.now() + 8 * 3600 * 1000).toISOString().split("T")[0];

// 共用查詢：回傳 { items: V2 原始資料, count: API 實際回傳筆數 }
// 注意：V2 的 $select 只要包含 Images／PostalAddress 等巢狀欄位就會回 500，所以不使用 $select
// 列表卡片用不到的欄位不放進快取（只留第一張圖），節省 localStorage 容量
const listDropFields = [
  "Description",
  "TrafficInfo",
  "ParkingInfo",
  "Remarks",
  "Facilities",
  "ServiceInfo",
  "RoomInfo",
  "Organizations",
  "Geometry",
];
const slim = (v) => {
  const item = { ...v, Images: (v.Images || []).slice(0, 1) };
  listDropFields.forEach((k) => delete item[k]);
  return item;
};
const query = (mode, { filter, page, top = perPage }) => {
  const name = v2Name[mode];
  const params = [`$top=${top}`, `$skip=${(page - 1) * top}`];
  if (filter.length) params.push(`$filter=${filter.join(" and ")}`);
  const url = `${BASE}/${name}?${params.join("&")}`;
  return cachedRequest(url, LIST_TTL, (json) => {
    const list = listOf(json);
    return { count: list.length, items: list.map(slim) };
  });
};

// 活動只顯示尚未結束的
const baseFilter = (mode) =>
  mode === "Activity" ? [`EndDateTime ge ${today()}`] : [];

// 抓取 景點/餐飲/旅宿/活動 相關資料
// 回傳 { items, count }，count === perPage 代表可能還有下一頁
export const getTravelInfo = (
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
      // 關鍵字符合分類名稱時，改用分類代碼比對（V2 的分類是數字代碼）
      const codes = Object.keys(classLabels[mode]).filter((c) =>
        classLabels[mode][c].includes(k)
      );
      codes.forEach((c) =>
        conds.push(`${classField[mode]}/any(c:c eq ${c})`)
      );
      // 嚴格模式（點分類標籤）有對到分類就只看分類，其餘情況才比對名稱與內容
      if (strict && codes.length) return;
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
export const getNearbyInfo = (mode, lat, lon, page = 1) => {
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
      (i.PositionLat - lat) ** 2 + (i.PositionLon - lon) ** 2;
    r.items.sort((a, b) => dist(a) - dist(b));
    return r;
  });
};

// 取得單筆資料：回傳 { mode, item }，item 為 V2 原始資料
export const getDetail = async (ID) => {
  const mode = getMode(ID);
  if (!mode) throw new Error();
  const name = v2Name[mode];
  const url = `${BASE}/${name}?$top=1&$filter=${name}ID eq '${odataStr(ID)}'`;
  const item = await cachedRequest(url, DETAIL_TTL, (json) => {
    const list = listOf(json);
    if (list.length === 0) throw new Error();
    return list[0];
  });
  return { mode, item };
};

// 偵測顯示模式（V2 唯一識別碼格式：Attraction_{機關代碼}_{流水號}）
export const getMode = (ID) => idPrefix[String(ID).split("_")[0]];
