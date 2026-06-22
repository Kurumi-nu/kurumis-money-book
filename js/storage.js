// localStorage を使ったデータの読み書きを担当する

const STORAGE_KEY = "kurumi_money_book_v1";

const DEFAULT_CATEGORIES = [
  { id: "entertainment", name: "娯楽", color: "#E3AFC2" },
  { id: "oshi", name: "推し活", color: "#D998B3" },
  { id: "subscription_work", name: "サブスク（仕事・勉強）", color: "#93B5CE" },
  { id: "subscription_other", name: "サブスク（仕事以外）", color: "#A8C9D6" },
  { id: "hospital", name: "病院", color: "#B9AED1" },
  { id: "medicine", name: "薬", color: "#A6C4BA" },
  { id: "paypay_card", name: "PayPayカード", color: "#7FA0BD" },
  { id: "other", name: "その他", color: "#CFC8C0" }
];

function defaultData() {
  return {
    categories: DEFAULT_CATEGORIES,
    transactions: []
  };
}

function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultData();
    const parsed = JSON.parse(raw);
    const base = defaultData();
    return {
      categories: parsed.categories && parsed.categories.length ? parsed.categories : base.categories,
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : []
    };
  } catch (e) {
    return defaultData();
  }
}

function saveData(data) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}
