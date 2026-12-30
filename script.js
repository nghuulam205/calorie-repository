const SESSION_KEY = "calo_ai_surplus_session_v1";
const currentUser = localStorage.getItem(SESSION_KEY);
if (!currentUser) location.href = "index.html";

const STORE_KEY = `calo_ai_surplus_v2_${currentUser}`;
const KEY_STORAGE = `gemini_api_key_${currentUser}`;
const MODEL_NAME = "gemini-3.5-flash-lite";
const MEAL_ORDER = ["Sáng", "Trưa", "Tối", "Phụ"];

const GOAL_CONFIG = {
  cut_mild:    { delta: -300, label: "Giảm cân nhẹ",      defaultPro: 2.0 },
  cut_steady:  { delta: -500, label: "Giảm cân đều",     defaultPro: 2.1 },
  recomp:      { delta: 0,    label: "Tăng cơ / Recomp", defaultPro: 2.0 },
  lean_bulk:   { delta: 250,  label: "Tăng cơ nạc",      defaultPro: 1.9 },
  steady_gain: { delta: 400,  label: "Tăng cân đều",     defaultPro: 1.8 },
  fast_gain:   { delta: 600,  label: "Tăng nhanh",       defaultPro: 1.8 }
};

document.getElementById("current-user").textContent = currentUser;
document.getElementById("logout-btn").onclick = () => {
  localStorage.removeItem(SESSION_KEY);
  location.href = "index.html";
};

const defaultState = { profile: null, byDate: {} };
let state = JSON.parse(localStorage.getItem(STORE_KEY) || "null") || defaultState;
let currentImageBase64 = "";
let currentImageMime = "image/jpeg";

const datePicker = document.getElementById("date-picker");
datePicker.value = new Date().toISOString().slice(0, 10);

const apiKeyInput = document.getElementById("api-key");
apiKeyInput.value = localStorage.getItem(KEY_STORAGE) || "";

document.getElementById("save-key-btn").onclick = () => {
  localStorage.setItem(KEY_STORAGE, apiKeyInput.value.trim());
  alert("Đã lưu API key cho tài khoản " + currentUser);
};

function saveState() { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
function getItems(d = datePicker.value) { return (state.byDate[d] ??= []); }

function setMacro(textId, barId, cur, target) {
  document.getElementById(textId).textContent = `${Math.round(cur)} / ${target || 0}g`;
  const pct = target ? Math.min(100, Math.round((cur / target) * 100)) : 0;
  document.getElementById(barId).style.width = `${pct}%`;
}

function renderWeekChart() {
  const chart = document.getElementById("week-chart");
  chart.innerHTML = "";
  const base = new Date(datePicker.value + "T00:00:00");
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(base);
    d.setDate(base.getDate() - i);
    const iso = d.toISOString().slice(0, 10);
    const total = (state.byDate[iso] || []).reduce((s, x) => s + (Number(x.cal) || 0), 0);
    days.push({ label: `${d.getDate()}/${d.getMonth() + 1}`, total });
  }
  const p = state.profile;
  const target = p?.target || 0;
  const isCut = (p?.delta || 0) < 0;
  const maxVal = Math.max(target || 2000, ...days.map(x => x.total), 1000);
  days.forEach(d => {
    const h = Math.round((d.total / maxVal) * 100);
    const hit = target && (isCut ? d.total <= target && d.total > 0 : d.total >= target);
    const col = document.createElement("div");
    col.className = "week-bar-col";
    col.innerHTML = `<span class="week-val">${d.total || ""}</span><div class="week-bar ${hit ? (isCut ? "cut" : "hit") : ""}" style="height:${h}%"></div><span class="week-label">${d.label}</span>`;
    chart.appendChild(col);
  });
}

function renderPlan() {
  const p = state.profile;
  if (!p) return;
  const delta = Number(p.delta) || 0;
  const weeklyKg = Number(((delta * 7) / 7700).toFixed(2));
  const sign = weeklyKg > 0 ? "+" : "";
  document.getElementById("tdee-val").textContent = p.tdee;
  document.getElementById("target-val").textContent = p.target;
  document.getElementById("pro-val").textContent = `${p.proteinG}g`;
  document.getElementById("gain-val").textContent = `${sign}${weeklyKg} kg`;
  document.getElementById("macro-note").textContent =
    `${p.modeLabel} (${delta >= 0 ? "+" : ""}${delta} kcal/ngày) · Gợi ý: ${p.proteinG}g P · ${p.carbG}g C · ${p.fatG}g F`;
}

function renderLog() {
  const items = getItems();
  const container = document.getElementById("meals-container");
  container.innerHTML = "";
  let totalCal = 0, totalP = 0, totalC = 0, totalF = 0;
  items.forEach(it => {
    totalCal += Number(it.cal) || 0;
    totalP += Number(it.protein) || 0;
    totalC += Number(it.carb) || 0;
    totalF += Number(it.fat) || 0;
  });

  MEAL_ORDER.forEach(mealName => {
    const rows = items.map((item, idx) => ({ item, idx })).filter(x => (x.item.meal || "Trưa") === mealName);
    if (!rows.length) return;
    const sum = rows.reduce((s, x) => s + (Number(x.item.cal) || 0), 0);
    const group = document.createElement("div");
    group.className = "meal-group";
    group.innerHTML = `<div class="meal-header"><span>Bữa ${mealName}</span><span>${sum} kcal</span></div>`;
    const ul = document.createElement("ul");
    ul.className = "food-list";
    rows.forEach(({ item, idx }) => {
      const li = document.createElement("li");
      li.innerHTML = `<span>${item.name} — <strong>${item.cal} kcal</strong> <small>(P:${item.protein || 0}g C:${item.carb || 0}g F:${item.fat || 0}g)</small></span><button type="button" class="del-btn" data-i="${idx}">Xóa</button>`;
      ul.appendChild(li);
    });
    group.appendChild(ul);
    container.appendChild(group);
  });
  if (!items.length) container.innerHTML = `<p class="note">Chưa có món ăn nào trong ngày này.</p>`;

  document.getElementById("total-cal").textContent = Math.round(totalCal);
  const p = state.profile;
  const bar = document.getElementById("progress-bar");
  const diffEl = document.getElementById("diff-text");
  if (!p?.target) {
    bar.style.width = "0%";
    diffEl.textContent = "Chưa đặt mục tiêu";
    setMacro("m-pro-text", "m-pro-bar", totalP, 0);
    setMacro("m-carb-text", "m-carb-bar", totalC, 0);
    setMacro("m-fat-text", "m-fat-bar", totalF, 0);
  } else {
    const pct = Math.round((totalCal / p.target) * 100);
    bar.style.width = `${Math.min(pct, 100)}%`;
    bar.classList.toggle("over", totalCal > p.target);
    const remain = p.target - Math.round(totalCal);
    diffEl.textContent = remain >= 0 ? `Còn thiếu ${remain} kcal (${pct}%)` : `Vượt mục tiêu +${Math.abs(remain)} kcal (${pct}%)`;
    setMacro("m-pro-text", "m-pro-bar", totalP, p.proteinG);
    setMacro("m-carb-text", "m-carb-bar", totalC, p.carbG);
    setMacro("m-fat-text", "m-fat-bar", totalF, p.fatG);
  }
  renderWeekChart();
}

document.getElementById("goal-mode").onchange = e => {
  const cfg = GOAL_CONFIG[e.target.value];
  if (cfg) document.getElementById("protein-per-kg").value = String(cfg.defaultPro);
};

document.getElementById("calc-btn").onclick = () => {
  const weight = Number(document.getElementById("weight").value);
  const height = Number(document.getElementById("height").value);
  const age = Number(document.getElementById("age").value);
  const gender = document.getElementById("gender").value;
  const activity = Number(document.getElementById("activity").value);
  const mode = document.getElementById("goal-mode").value;
  const proPerKg = Number(document.getElementById("protein-per-kg").value);
  if (!weight || !height || !age) return alert("Nhập đủ cân nặng, chiều cao, tuổi.");

  const cfg = GOAL_CONFIG[mode] || GOAL_CONFIG.steady_gain;
  const bmr = 10 * weight + 6.25 * height - 5 * age + (gender === "male" ? 5 : -161);
  const tdee = Math.round(bmr * activity);
  const target = Math.max(1200, tdee + cfg.delta);
  const proteinG = Math.round(weight * proPerKg);
  const fatG = Math.round(weight * (cfg.delta < 0 ? 0.8 : 0.9));
  const carbG = Math.max(0, Math.round((target - proteinG * 4 - fatG * 9) / 4));

  state.profile = { weight, tdee, target, delta: cfg.delta, proteinG, carbG, fatG, modeLabel: cfg.label };
  saveState();
  renderPlan();
  renderLog();
};

document.getElementById("add-manual-btn").onclick = () => {
  const name = document.getElementById("manual-name").value.trim();
  const meal = document.getElementById("manual-meal").value;
  const cal = Number(document.getElementById("manual-cal").value);
  if (!name || !cal) return alert("Nhập tối thiểu tên món và số calo.");
  getItems().push({
    name, meal, cal,
    protein: Number(document.getElementById("manual-pro").value) || 0,
    carb: Number(document.getElementById("manual-carb").value) || 0,
    fat: Number(document.getElementById("manual-fat").value) || 0
  });
  saveState();
  renderLog();
  ["manual-name", "manual-cal", "manual-pro", "manual-carb", "manual-fat"].forEach(id => (document.getElementById(id).value = ""));
};

function compressImageToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const scale = Math.min(1, 1024 / Math.max(img.width, img.height));
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        const url = canvas.toDataURL("image/jpeg", 0.82);
        resolve({ base64: url.split(",")[1], mime: "image/jpeg", previewUrl: url });
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

document.getElementById("photo-input").onchange = async e => {
  const file = e.target.files?.[0];
  if (!file) return;
  const c = await compressImageToBase64(file);
  currentImageBase64 = c.base64;
  currentImageMime = c.mime;
  document.getElementById("preview-img").src = c.previewUrl;
  document.getElementById("preview-wrap").hidden = false;
  document.getElementById("analyze-btn").disabled = false;
};

document.getElementById("analyze-btn").onclick = async () => {
  const apiKey = apiKeyInput.value.trim();
  if (!apiKey) return alert("Bạn cần nhập Gemini API Key trước khi phân tích ảnh.");
  if (!currentImageBase64) return;
  const hint = document.getElementById("portion-hint").value.trim();
  const box = document.getElementById("ai-result");
  box.hidden = false;
  box.innerHTML = "Đang nhận diện món ăn và ước lượng calo...";

  const prompt = [
    `Phân tích ảnh món ăn này (ghi chú khẩu phần: "${hint || "không có"}").`,
    "Trả về DUY NHẤT JSON hợp lệ:",
    '{"dish_summary":"tên bữa ăn","items":[{"name":"tên món","cal":0,"protein":0,"carb":0,"fat":0}],"total_cal":0,"confidence":"thấp/trung bình/cao","note":"lưu ý ngắn"}'
  ].join("\n");

  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL_NAME}:generateContent?key=${encodeURIComponent(apiKey)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }, { inline_data: { mime_type: currentImageMime, data: currentImageBase64 } }] }],
        generationConfig: { responseMimeType: "application/json" }
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error?.message || "Lỗi gọi API");
    const parsed = JSON.parse(data.candidates?.[0]?.content?.parts?.[0]?.text || "{}");
    const rows = (parsed.items || []).map(it => `<div class="ai-item"><span>${it.name}</span><strong>${it.cal} kcal</strong></div>`).join("");
    box.innerHTML = `
      <div><strong>${parsed.dish_summary || "Món ăn"}</strong> (${parsed.confidence || "trung bình"})</div>
      ${rows}
      <p style="margin:8px 0 4px;"><strong>Tổng: ${parsed.total_cal || 0} kcal</strong></p>
      <p class="note" style="margin:0;">${parsed.note || ""}</p>
      <div class="ai-actions">
        <select id="ai-meal-select">
          <option value="Sáng">Bữa sáng</option><option value="Trưa" selected>Bữa trưa</option>
          <option value="Tối">Bữa tối</option><option value="Phụ">Bữa phụ</option>
        </select>
        <button type="button" id="apply-ai-btn" class="btn-primary">Thêm vào nhật ký</button>
      </div>
    `;
    document.getElementById("apply-ai-btn").onclick = () => {
      const sum = k => Math.round((parsed.items || []).reduce((s, x) => s + (Number(x[k]) || 0), 0));
      getItems().push({
        name: `[AI] ${parsed.dish_summary || "Bữa ăn"}`,
        meal: document.getElementById("ai-meal-select").value,
        cal: Number(parsed.total_cal) || 0,
        protein: sum("protein"), carb: sum("carb"), fat: sum("fat")
      });
      saveState();
      renderLog();
    };
  } catch (err) {
    box.innerHTML = `Không phân tích được ảnh: <strong>${err.message}</strong>`;
  }
};

document.getElementById("meals-container").onclick = e => {
  if (!e.target.classList.contains("del-btn")) return;
  getItems().splice(Number(e.target.dataset.i), 1);
  saveState();
  renderLog();
};

document.getElementById("clear-day-btn").onclick = () => {
  if (!confirm("Xóa toàn bộ món ăn của ngày đang chọn?")) return;
  state.byDate[datePicker.value] = [];
  saveState();
  renderLog();
};

datePicker.onchange = renderLog;
renderPlan();
renderLog();
const FOOD_DB = {
  "cơm trắng": { unit: "g", base: 100, cal: 130, pro: 2.7, carb: 28, fat: 0.3 },
  "ức gà luộc": { unit: "g", base: 100, cal: 165, pro: 31, carb: 0, fat: 3.6 },
  "thịt bò nạc": { unit: "g", base: 100, cal: 217, pro: 26, carb: 0, fat: 12 },
  "trứng gà": { unit: "quả", base: 1, cal: 72, pro: 6.3, carb: 0.4, fat: 4.8 },
  "chuối": { unit: "quả", base: 1, cal: 105, pro: 1.3, carb: 27, fat: 0.4 },
  "yến mạch": { unit: "g", base: 100, cal: 389, pro: 16.9, carb: 66.3, fat: 6.9 },
  "sữa tươi không đường": { unit: "ml", base: 100, cal: 62, pro: 3.2, carb: 4.8, fat: 3.3 },
  "phở bò": { unit: "tô", base: 1, cal: 450, pro: 25, carb: 55, fat: 12 }
};

const presetList = document.getElementById("food-presets");
if (presetList) {
  Object.keys(FOOD_DB).forEach(name => {
    const opt = document.createElement("option");
    opt.value = name;
    presetList.appendChild(opt);
  });
}

function matchFoodPreset(rawName) {
  const q = rawName.trim().toLowerCase();
  if (!q) return null;
  if (FOOD_DB[q]) return FOOD_DB[q];
  const found = Object.keys(FOOD_DB).find(k => q.includes(k));
  return found ? FOOD_DB[found] : null;
}

function applyManualAutoCalc() {
  const name = document.getElementById("manual-name").value;
  const qtyInput = Number(document.getElementById("manual-grams").value);
  const calEl = document.getElementById("manual-cal");
  const proEl = document.getElementById("manual-pro");
  const carbEl = document.getElementById("manual-carb");
  const fatEl = document.getElementById("manual-fat");
  const hintEl = document.getElementById("manual-hint");

  const preset = matchFoodPreset(name);
  if (preset) {
    const qty = qtyInput > 0 ? qtyInput : (preset.unit === "g" || preset.unit === "ml" ? 100 : 1);
    const ratio = qty / preset.base;
    proEl.value = (preset.pro * ratio).toFixed(1).replace(/\.0$/, "");
    carbEl.value = (preset.carb * ratio).toFixed(1).replace(/\.0$/, "");
    fatEl.value = (preset.fat * ratio).toFixed(1).replace(/\.0$/, "");
    calEl.value = Math.round(preset.cal * ratio);
    hintEl.textContent = `Đã tính theo mẫu "${name}" (${qty} ${preset.unit}) — có thể sửa lại trước khi thêm.`;
    return;
  }

  const p = Number(proEl.value) || 0;
  const c = Number(carbEl.value) || 0;
  const f = Number(fatEl.value) || 0;
  if (p || c || f) {
    calEl.value = Math.round(p * 4 + c * 4 + f * 9);
    hintEl.textContent = "Đã tự tính Kcal từ Protein/Carb/Fat (4-4-9).";
  }
}

document.getElementById("auto-calc-btn").onclick = applyManualAutoCalc;
["manual-pro", "manual-carb", "manual-fat"].forEach(id => {
  document.getElementById(id).addEventListener("input", () => {
    const calEl = document.getElementById("manual-cal");
    if (calEl.dataset.manualEdited === "1") return;
    const p = Number(document.getElementById("manual-pro").value) || 0;
    const c = Number(document.getElementById("manual-carb").value) || 0;
    const f = Number(document.getElementById("manual-fat").value) || 0;
    calEl.value = Math.round(p * 4 + c * 4 + f * 9);
  });
});
document.getElementById("manual-cal").addEventListener("input", e => {
  e.target.dataset.manualEdited = e.target.value ? "1" : "";
});

document.getElementById("ai-estimate-btn").onclick = async () => {
  const name = document.getElementById("manual-name").value.trim();
  const qty = document.getElementById("manual-grams").value.trim() || "1 khẩu phần";
  const key = apiKeyInput.value.trim();
  const hintEl = document.getElementById("manual-hint");

  if (!name) return alert("Nhập tên món trước khi bấm AI ước lượng.");
  if (!key) return alert("Chưa có Gemini API Key cho tài khoản này.");

  hintEl.textContent = "Đang hỏi Gemini ước lượng dinh dưỡng...";
  const prompt = `Ước lượng dinh dưỡng cho món: "${name}", lượng: "${qty}". Trả về DUY NHẤT JSON: {"cal":0,"protein":0,"carb":0,"fat":0}`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL_NAME}:generateContent?key=${encodeURIComponent(key)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: "application/json" }
        })
      }
    );
    const data = await res.json();
    if (!res.ok) throw new Error(data.error?.message || "Lỗi API");
    const parsed = JSON.parse(data.candidates?.[0]?.content?.parts?.[0]?.text || "{}");

    document.getElementById("manual-cal").value = Math.round(Number(parsed.cal) || 0);
    document.getElementById("manual-pro").value = Math.round(Number(parsed.protein) || 0);
    document.getElementById("manual-carb").value = Math.round(Number(parsed.carb) || 0);
    document.getElementById("manual-fat").value = Math.round(Number(parsed.fat) || 0);
    document.getElementById("manual-cal").dataset.manualEdited = "1";
    hintEl.textContent = "AI đã điền Kcal & Macro — kiểm tra lại rồi bấm Thêm vào nhật ký.";
  } catch (err) {
    hintEl.textContent = `Không ước lượng được: ${err.message}`;
  }
};
const CUSTOM_FOOD_KEY = `calo_custom_foods_${currentUser}`;
const customFoods = JSON.parse(localStorage.getItem(CUSTOM_FOOD_KEY) || "{}");
const ALL_FOOD_DB = {
  ...(typeof FOOD_DB !== "undefined" ? FOOD_DB : {}),
  ...(typeof EXTRA_FOOD_DB !== "undefined" ? EXTRA_FOOD_DB : {}),
  ...customFoods
};

const dl = document.getElementById("food-presets");
if (dl) {
  dl.innerHTML = "";
  Object.keys(ALL_FOOD_DB).sort().forEach(name => {
    const opt = document.createElement("option");
    opt.value = name;
    dl.appendChild(opt);
  });
}

// Ghi đè nhẹ matchFoodPreset nếu đã có
window.matchFoodPreset = (rawName) => {
  const q = rawName.trim().toLowerCase();
  if (!q) return null;
  if (ALL_FOOD_DB[q]) return ALL_FOOD_DB[q];
  const found = Object.keys(ALL_FOOD_DB).find(k => q.includes(k));
  return found ? ALL_FOOD_DB[found] : null;
};
