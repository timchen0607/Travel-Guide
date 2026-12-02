// 畫面顯示用的小工具：API 資料維持 V2 原始格式，需要加工的地方在這裡處理
import { v2Name, classLabels, classField } from "./lib.js";

// 唯一識別碼、名稱（欄位名稱依模式不同：AttractionID、EventName…）
const idOf = (mode, item) => item[v2Name[mode] + "ID"];
const nameOf = (mode, item) => item[v2Name[mode] + "Name"];

// 縣市 + 區 + 街道
const addressOf = (item) => {
  const a = item.PostalAddress || {};
  return [a.City, a.Town, a.StreetAddress].filter(Boolean).join("");
};

// 第一組電話（含分機）
const phoneOf = (item) => {
  const tel = (item.Telephones || [])[0];
  if (!tel || !tel.Tel) return "";
  return tel.Tel + (tel.Ext ? "#" + tel.Ext : "");
};

// 分類代碼 => 中文名稱
const classesOf = (mode, item) =>
  (item[classField[mode]] || []).map((c) => classLabels[mode][c]).filter(Boolean);

// 費用：旅宿顯示房價區間，其餘使用 FeeInfo
const feeOf = (item) => {
  if (item.LowestPrice && item.CeilingPrice)
    return `參考房價 ${item.LowestPrice} ~ ${item.CeilingPrice} 元`;
  return item.FeeInfo || "";
};

// 活動日期：只取日期部分；同一天回傳單一日期
const dateOf = (str) => (str ? str.split("T")[0] : "");
const eventDate = (item) => {
  const start = dateOf(item.StartDateTime);
  const end = dateOf(item.EndDateTime);
  return { start, end, same: !!start && start === end };
};

const organizerOf = (item) => {
  const org = (item.Organizations || []).find((o) => o.Class === "Organizer");
  return org ? org.Name : "";
};

// 介紹文字：每個句號後空一行方便閱讀
const paragraphs = (text) => (text ? text.split("。").join("。\n\n") : "");
// 交通資訊以「［開車前往］」「［大眾運輸］」分段顯示
const trafficText = (text) => (text ? text.replace(/［/g, "\n\n［") : "");

export {
  idOf,
  nameOf,
  addressOf,
  phoneOf,
  classesOf,
  feeOf,
  eventDate,
  organizerOf,
  paragraphs,
  trafficText,
};
