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
export const dataFilter = (arr, count = 4, seed = null) => {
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
