// 台灣地區列表
const regionLib = ["North", "Central", "South", "East&Outer"];
// 台灣各縣市資料
const cityLib = {
  Taiwan: { name: "臺灣", icon: "main-island", region: "All" },
  Taipei: { name: "台北", icon: "postbox2", region: "North" },
  NewTaipei: { name: "新北", icon: "queens-head", region: "North" },
  Keelung: { name: "基隆", icon: "ershawan", region: "North" },
  Taoyuan: { name: "桃園", icon: "slipper", region: "North" },
  Hsinchu: { name: "竹市", icon: "green-man", region: "North" },
  HsinchuCounty: { name: "竹縣", icon: "red-man", region: "North" },
  YilanCounty: { name: "宜蘭", icon: "ly-mus", region: "North" },
  MiaoliCounty: { name: "苗栗", icon: "longteng-brg", region: "Central" },
  Taichung: { name: "台中", icon: "taichung-park", region: "Central" },
  ChanghuaCounty: { name: "彰化", icon: "bagua", region: "Central" },
  NantouCounty: { name: "南投", icon: "black-bear", region: "Central" },
  YunlinCounty: { name: "雲林", icon: "fortune", region: "Central" },
  Chiayi: { name: "嘉市", icon: "taiwanese-bag", region: "South" },
  ChiayiCounty: { name: "嘉縣", icon: "alishan-rw", region: "South" },
  Tainan: { name: "台南", icon: "provintia", region: "South" },
  Kaohsiung: { name: "高雄", icon: "dt-pagoda", region: "South" },
  PingtungCounty: { name: "屏東", icon: "vase-rock", region: "South" },
  PenghuCounty: { name: "澎湖", icon: "penghu-islands", region: "South" },
  HualienCounty: { name: "花蓮", icon: "balloon", region: "East&Outer" },
  TaitungCounty: { name: "臺東", icon: "flying-fish", region: "East&Outer" },
  KinmenCounty: { name: "金門", icon: "kinmen-island", region: "East&Outer" },
  LienchiangCounty: { name: "連江", icon: "jug", region: "East&Outer" },
};
// 搜尋主題列表
const themeLib = [
  { id: 1, name: "觀光遊憩", keywords: "觀光,遊憩" },
  { id: 2, name: "自然風景", keywords: "自然,風景" },
  { id: 3, name: "地方特產", keywords: "地方特產" },
  { id: 4, name: "異國料理", keywords: "異國料理" },
  { id: 5, name: "度假民宿", keywords: "度假,民宿" },
  { id: 6, name: "國際旅館", keywords: "國際,旅館" },
  { id: 7, name: "節慶活動", keywords: "節慶活動" },
  { id: 8, name: "藝文體驗", keywords: "藝文,體驗" },
];
// 模式列表
const modeLib = {
  ScenicSpot: { title: "景點", color: "#3fb195" },
  Restaurant: { title: "餐飲", color: "#ff9999" },
  Hotel: { title: "旅宿", color: "#a79bfd" },
  Activity: { title: "活動", color: "#feb155" },
};
// 隨機標語列表
const sloganLib = [
  ["探索。", "福爾摩沙"],
  ["尋找。", "山林秘境"],
  ["體驗。", "節慶活動"],
  ["發現。", "異國美食"],
  ["徜徉。", "蔚藍大海"],
  ["尋覓。", "文化古蹟"],
];

// 畫面使用的 mode => V2 端點名稱
const v2Name = {
  ScenicSpot: "Attraction",
  Restaurant: "Restaurant",
  Hotel: "Hotel",
  Activity: "Event",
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

export {
  regionLib,
  cityLib,
  themeLib,
  modeLib,
  sloganLib,
  v2Name,
  classLabels,
  classField,
  idPrefix,
  cityName,
};
