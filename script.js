const SESSION_KEY = "calo_ai_surplus_session_v1";
const currentUser = localStorage.getItem(SESSION_KEY) || "khach";
if (!localStorage.getItem(SESSION_KEY)) {
  localStorage.setItem(SESSION_KEY, "khach");
}

const USERS_KEY = "calo_ai_surplus_users_v1";
const STORE_KEY = `calo_ai_surplus_v2_${currentUser}`;
const KEY_STORAGE = `gemini_api_key_${currentUser}`;
const CUSTOM_FOOD_KEY = `calo_custom_foods_${currentUser}`;
const MODEL_NAME = "gemini-3.5-flash-lite";
const MEAL_ORDER = ["Sáng", "Trưa", "Tối", "Phụ"];
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

const GOAL_CONFIG = {
  cut_mild:    { delta: -300, label: "Giảm cân nhẹ",      defaultPro: 2.0 },
  cut_steady:  { delta: -500, label: "Giảm cân đều",     defaultPro: 2.1 },
  recomp:      { delta: 0,    label: "Tăng cơ / Recomp", defaultPro: 2.0 },
  lean_bulk:   { delta: 250,  label: "Tăng cơ nạc",      defaultPro: 1.9 },
  steady_gain: { delta: 400,  label: "Tăng cân đều",     defaultPro: 1.8 },
  fast_gain:   { delta: 600,  label: "Tăng nhanh",       defaultPro: 1.8 }
};

const BASE_FOOD_DB = {
  "cơm trắng": { unit: "g", base: 100, cal: 130, pro: 2.7, carb: 28, fat: 0.3, cat: "rice" },
  "ức gà luộc": { unit: "g", base: 100, cal: 165, pro: 31, carb: 0, fat: 3.6, cat: "meat" },
  "thịt bò nạc": { unit: "g", base: 100, cal: 217, pro: 26, carb: 0, fat: 12, cat: "meat" },
  "trứng gà": { unit: "quả", base: 1, cal: 72, pro: 6.3, carb: 0.4, fat: 4.8, cat: "meat" },
  "chuối": { unit: "quả", base: 1, cal: 105, pro: 1.3, carb: 27, fat: 0.4, cat: "veg" },
  "yến mạch": { unit: "g", base: 100, cal: 389, pro: 16.9, carb: 66.3, fat: 6.9, cat: "rice" },
  "sữa tươi không đường": { unit: "ml", base: 100, cal: 62, pro: 3.2, carb: 4.8, fat: 3.3, cat: "veg" },
  "phở bò": { unit: "tô", base: 1, cal: 450, pro: 25, carb: 55, fat: 12, cat: "noodle" }
};

function safeParse(raw, fallback) {
  try { return JSON.parse(raw); } catch { return fallback; }
}

const defaultState = { profile: null, byDate: {}, water: {}, workouts: {} };
let state = {
  ...defaultState,
  ...(safeParse(localStorage.getItem(STORE_KEY), null) || {})
};
state.byDate = state.byDate || {};
state.water = state.water || {};
state.workouts = state.workouts || {};

let customFoods = safeParse(localStorage.getItem(CUSTOM_FOOD_KEY), {}) || {};
let currentImageBase64 = "";
let currentImageMime = "image/jpeg";
let aiController = null;

// Header & Đăng xuất
const currentUserEl = document.getElementById("current-user");
if (currentUserEl) currentUserEl.textContent = currentUser;

document.getElementById("logout-btn")?.addEventListener("click", () => {
  localStorage.removeItem(SESSION_KEY);
  location.href = "index.html";
});

// Ngày & API Key
const datePicker = document.getElementById("date-picker");
if (datePicker && !datePicker.value) {
  datePicker.value = new Date().toISOString().slice(0, 10);
}

const apiKeyInput = document.getElementById("api-key");
if (apiKeyInput) {
  apiKeyInput.value = localStorage.getItem(KEY_STORAGE) || "";
}

document.getElementById("save-key-btn")?.addEventListener("click", () => {
  if (!apiKeyInput) return;
  localStorage.setItem(KEY_STORAGE, apiKeyInput.value.trim());
  alert("Đã lưu API key cho tài khoản " + currentUser);
});

function saveState() {
  localStorage.setItem(STORE_KEY, JSON.stringify(state));
}
function getCurrentDate() {
  return datePicker?.value || new Date().toISOString().slice(0, 10);
}
function getItems(d = getCurrentDate()) {
  return (state.byDate[d] ??= []);
}

// Từ điển món ăn (gốc + foods-vn.js + món của tôi)
function getExtraDB() {
  return typeof EXTRA_FOOD_DB !== "undefined" && EXTRA_FOOD_DB ? EXTRA_FOOD_DB : {};
}
function getMergedDB() {
  return { ...BASE_FOOD_DB, ...getExtraDB(), ...customFoods };
}
function getFoodCategory(name, entry) {
  if (entry?.cat) return entry.cat;
  if (typeof detectFoodCategory === "function") return detectFoodCategory(name, entry);
  return "all";
}

function rebuildDatalist() {
  const dl = document.getElementById("food-presets");
  if (!dl) return;
  const cat = document.getElementById("food-cat-filter")?.value || "all";
  const source = cat === "custom" ? customFoods : getMergedDB();

  dl.innerHTML = "";
  Object.entries(source)
    .filter(([name, entry]) => {
      if (cat === "all" || cat === "custom") return true;
      return getFoodCategory(name, entry) === cat;
    })
    .sort(([a], [b]) => a.localeCompare(b, "vi"))
    .forEach(([name]) => {
      const opt = document.createElement("option");
      opt.value = name;
      dl.appendChild(opt);
    });
}

function matchFoodPreset(rawName) {
  const q = (rawName || "").trim().toLowerCase();
  if (!q) return null;
  const db = getMergedDB();
  if (db[q]) return db[q];
  const hit = Object.keys(db).find(k => q.includes(k));
  return hit ? db[hit] : null;
}

// Hiển thị Macro & Biểu đồ 7 ngày
function setMacro(textId, barId, cur, target) {
  const textEl = document.getElementById(textId);
  const barEl = document.getElementById(barId);
  if (textEl) textEl.textContent = `${Math.round(cur)} / ${target || 0}g`;
  if (barEl) {
    const pct = target ? Math.min(100, Math.round((cur / target) * 100)) : 0;
    barEl.style.width = `${pct}%`;
  }
}

function renderWeekChart() {
  const chart = document.getElementById("week-chart");
  if (!chart) return;
  chart.innerHTML = "";

  const base = new Date(getCurrentDate() + "T00:00:00");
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
    const hit = target && (isCut ? d.total > 0 && d.total <= target : d.total >= target);
    const col = document.createElement("div");
    col.className = "week-bar-col";
    col.innerHTML = `
      <span class="week-val">${d.total || ""}</span>
      <div class="week-bar ${hit ? (isCut ? "cut" : "hit") : ""}" style="height:${h}%"></div>
      <span class="week-label">${d.label}</span>
    `;
    chart.appendChild(col);
  });
}

function hydrateProfileForm() {
  const p = state.profile;
  if (!p) return;
  const setVal = (id, v) => {
    const el = document.getElementById(id);
    if (el && v !== undefined && v !== null) el.value = String(v);
  };
  setVal("weight", p.weight);
  setVal("height", p.height);
  setVal("age", p.age);
  setVal("gender", p.gender);
  setVal("activity", p.activity);
  setVal("goal-mode", p.goalMode);
  setVal("protein-per-kg", p.proPerKg);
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

function renderExtras() {
  const d = getCurrentDate();
  const water = Number(state.water[d]) || 0;
  const burned = Number(state.workouts[d]) || 0;
  const eaten = (state.byDate[d] || []).reduce((s, x) => s + (Number(x.cal) || 0), 0);

  const wEl = document.getElementById("water-val");
  const bEl = document.getElementById("workout-val");
  const bIn = document.getElementById("workout-input");
  const nEl = document.getElementById("net-cal-note");

  if (wEl) wEl.textContent = `${water} ml`;
  if (bEl) bEl.textContent = `${burned} kcal`;
  if (bIn && document.activeElement !== bIn) bIn.value = burned || "";
  if (nEl) {
    nEl.textContent = `Nạp ròng hôm nay: ${Math.max(0, Math.round(eaten - burned))} kcal (Đã ăn ${Math.round(eaten)} - Tập ${burned})`;
  }
}

function renderLog() {
  const items = getItems();
  const container = document.getElementById("meals-container");
  if (!container) return;
  container.innerHTML = "";

  let totalCal = 0, totalP = 0, totalC = 0, totalF = 0;
  items.forEach(it => {
    totalCal += Number(it.cal) || 0;
    totalP += Number(it.protein) || 0;
    totalC += Number(it.carb) || 0;
    totalF += Number(it.fat) || 0;
  });

  MEAL_ORDER.forEach(mealName => {
    const rows = items
      .map((item, idx) => ({ item, idx }))
      .filter(x => (x.item.meal || "Trưa") === mealName);
    if (!rows.length) return;

    const sum = rows.reduce((s, x) => s + (Number(x.item.cal) || 0), 0);
    const group = document.createElement("div");
    group.className = "meal-group";
    group.innerHTML = `<div class="meal-header"><span>Bữa ${mealName}</span><span>${sum} kcal</span></div>`;

    const ul = document.createElement("ul");
    ul.className = "food-list";
    rows.forEach(({ item, idx }) => {
      const li = document.createElement("li");
      li.innerHTML = `
        <span>${item.name} — <strong>${item.cal} kcal</strong> <small>(P:${item.protein || 0}g C:${item.carb || 0}g F:${item.fat || 0}g)</small></span>
        <button type="button" class="del-btn" data-i="${idx}">Xóa</button>
      `;
      ul.appendChild(li);
    });
    group.appendChild(ul);
    container.appendChild(group);
  });

  if (!items.length) {
    container.innerHTML = `<p class="note">Chưa có món ăn nào trong ngày này.</p>`;
  }

  document.getElementById("total-cal").textContent = Math.round(totalCal);
  const p = state.profile;
  const bar = document.getElementById("progress-bar");
  const diffEl = document.getElementById("diff-text");

  if (!p?.target) {
    if (bar) bar.style.width = "0%";
    if (diffEl) diffEl.textContent = "Chưa đặt mục tiêu";
    setMacro("m-pro-text", "m-pro-bar", totalP, 0);
    setMacro("m-carb-text", "m-carb-bar", totalC, 0);
    setMacro("m-fat-text", "m-fat-bar", totalF, 0);
  } else {
    const pct = Math.round((totalCal / p.target) * 100);
    if (bar) {
      bar.style.width = `${Math.min(pct, 100)}%`;
      bar.classList.toggle("over", totalCal > p.target);
    }
    if (diffEl) {
      const remain = p.target - Math.round(totalCal);
      diffEl.textContent = remain >= 0
        ? `Còn thiếu ${remain} kcal (${pct}%)`
        : `Vượt mục tiêu +${Math.abs(remain)} kcal (${pct}%)`;
    }
    setMacro("m-pro-text", "m-pro-bar", totalP, p.proteinG);
    setMacro("m-carb-text", "m-carb-bar", totalC, p.carbG);
    setMacro("m-fat-text", "m-fat-bar", totalF, p.fatG);
  }

  renderWeekChart();
  renderExtras();
}

// 1. Tính TDEE
document.getElementById("goal-mode")?.addEventListener("change", e => {
  const cfg = GOAL_CONFIG[e.target.value];
  const proSel = document.getElementById("protein-per-kg");
  if (cfg && proSel) proSel.value = String(cfg.defaultPro);
});

document.getElementById("calc-btn")?.addEventListener("click", () => {
  const weight = Number(document.getElementById("weight").value);
  const height = Number(document.getElementById("height").value);
  const age = Number(document.getElementById("age").value);
  const gender = document.getElementById("gender").value;
  const activity = Number(document.getElementById("activity").value);
  const goalMode = document.getElementById("goal-mode").value;
  const proPerKg = Number(document.getElementById("protein-per-kg").value);

  if (!weight || !height || !age) return alert("Nhập đủ cân nặng, chiều cao, tuổi.");

  const cfg = GOAL_CONFIG[goalMode] || GOAL_CONFIG.steady_gain;
  const bmr = 10 * weight + 6.25 * height - 5 * age + (gender === "male" ? 5 : -161);
  const tdee = Math.round(bmr * activity);
  const target = Math.max(1200, tdee + cfg.delta);
  const proteinG = Math.round(weight * proPerKg);
  const fatG = Math.round(weight * (cfg.delta < 0 ? 0.8 : 0.9));
  const carbG = Math.max(0, Math.round((target - proteinG * 4 - fatG * 9) / 4));

  state.profile = {
    weight, height, age, gender, activity, goalMode, proPerKg,
    tdee, target, delta: cfg.delta, proteinG, carbG, fatG, modeLabel: cfg.label
  };
  saveState();
  renderPlan();
  renderLog();
});

// 2. AI phân tích ảnh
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

document.getElementById("photo-input")?.addEventListener("change", async e => {
  const file = e.target.files?.[0];
  if (!file) return;
  if (file.size > MAX_IMAGE_BYTES) {
    alert("Ảnh vượt quá 8MB, hãy chọn ảnh nhỏ hơn.");
    e.target.value = "";
    return;
  }
  const c = await compressImageToBase64(file);
  currentImageBase64 = c.base64;
  currentImageMime = c.mime;
  document.getElementById("preview-img").src = c.previewUrl;
  document.getElementById("preview-wrap").hidden = false;
  document.getElementById("analyze-btn").disabled = false;
});

document.getElementById("cancel-ai-btn")?.addEventListener("click", () => {
  if (aiController) aiController.abort();
});

document.getElementById("analyze-btn")?.addEventListener("click", async () => {
  const apiKey = apiKeyInput?.value.trim() || "";
  if (!apiKey) return alert("Bạn cần nhập Gemini API Key trước khi phân tích ảnh.");
  if (!currentImageBase64) return;

  const hint = document.getElementById("portion-hint")?.value.trim() || "";
  const box = document.getElementById("ai-result");
  const cancelBtn = document.getElementById("cancel-ai-btn");

  box.hidden = false;
  box.innerHTML = "Đang nhận diện món ăn và ước lượng calo...";
  aiController = new AbortController();
  if (cancelBtn) cancelBtn.hidden = false;

  const prompt = [
    `Phân tích ảnh món ăn này (ghi chú khẩu phần: "${hint || "không có"}").`,
    "Trả về DUY NHẤT JSON hợp lệ:",
    '{"dish_summary":"tên bữa ăn","items":[{"name":"tên món","cal":0,"protein":0,"carb":0,"fat":0}],"total_cal":0,"confidence":"thấp/trung bình/cao","note":"lưu ý ngắn"}'
  ].join("\n");

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL_NAME}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: aiController.signal,
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }, { inline_data: { mime_type: currentImageMime, data: currentImageBase64 } }] }],
          generationConfig: { responseMimeType: "application/json" }
        })
      }
    );
    const data = await res.json();
    if (!res.ok) throw new Error(data.error?.message || "Lỗi gọi API");
    const parsed = safeParse(data.candidates?.[0]?.content?.parts?.[0]?.text || "{}", {});
    const rows = (parsed.items || [])
      .map(it => `<div class="ai-item"><span>${it.name}</span><strong>${it.cal} kcal</strong></div>`)
      .join("");

    box.innerHTML = `
      <div><strong>${parsed.dish_summary || "Món ăn"}</strong> (${parsed.confidence || "trung bình"})</div>
      ${rows}
      <p style="margin:8px 0 4px;"><strong>Tổng: ${parsed.total_cal || 0} kcal</strong></p>
      <p class="note" style="margin:0;">${parsed.note || ""}</p>
      <label class="note" style="display:flex;align-items:center;gap:6px;margin-top:8px;">
        <input type="checkbox" id="save-ai-custom" checked style="width:auto;" />
        Lưu món này vào "Món của tôi"
      </label>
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
      const cal = Number(parsed.total_cal) || 0;
      const pro = sum("protein"), carb = sum("carb"), fat = sum("fat");
      const dishName = parsed.dish_summary || "Bữa ăn";

      getItems().push({ name: `[AI] ${dishName}`, meal: document.getElementById("ai-meal-select").value, cal, protein: pro, carb, fat });
      if (document.getElementById("save-ai-custom")?.checked && cal > 0) {
        customFoods[dishName.toLowerCase()] = { unit: "phần", base: 1, cal, pro, carb, fat, cat: "custom" };
        localStorage.setItem(CUSTOM_FOOD_KEY, JSON.stringify(customFoods));
        rebuildDatalist();
      }
      saveState();
      renderLog();
    };
  } catch (err) {
    box.innerHTML = err.name === "AbortError"
      ? "Đã hủy phân tích ảnh."
      : `Không phân tích được ảnh: <strong>${err.message}</strong> (kiểm tra API key hoặc quota).`;
  } finally {
    aiController = null;
    if (cancelBtn) cancelBtn.hidden = true;
  }
});

// 3. Nhập tay tự tính calo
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
    calEl.dataset.manualEdited = "";
    if (hintEl) hintEl.textContent = `Đã tính theo mẫu "${name}" (${qty} ${preset.unit}) — sửa được trước khi thêm.`;
    return;
  }

  const p = Number(proEl.value) || 0;
  const c = Number(carbEl.value) || 0;
  const f = Number(fatEl.value) || 0;
  if (p || c || f) {
    calEl.value = Math.round(p * 4 + c * 4 + f * 9);
    if (hintEl) hintEl.textContent = "Đã tự tính Kcal từ Protein/Carb/Fat (4-4-9).";
  }
}

document.getElementById("auto-calc-btn")?.addEventListener("click", applyManualAutoCalc);
document.getElementById("food-cat-filter")?.addEventListener("change", rebuildDatalist);

["manual-pro", "manual-carb", "manual-fat"].forEach(id => {
  document.getElementById(id)?.addEventListener("input", () => {
    const calEl = document.getElementById("manual-cal");
    if (!calEl || calEl.dataset.manualEdited === "1") return;
    const p = Number(document.getElementById("manual-pro").value) || 0;
    const c = Number(document.getElementById("manual-carb").value) || 0;
    const f = Number(document.getElementById("manual-fat").value) || 0;
    calEl.value = Math.round(p * 4 + c * 4 + f * 9);
  });
});

document.getElementById("manual-cal")?.addEventListener("input", e => {
  e.target.dataset.manualEdited = e.target.value ? "1" : "";
});

document.getElementById("ai-estimate-btn")?.addEventListener("click", async () => {
  const name = document.getElementById("manual-name").value.trim();
  const qty = document.getElementById("manual-grams").value.trim() || "1 khẩu phần";
  const key = apiKeyInput?.value.trim() || "";
  const hintEl = document.getElementById("manual-hint");

  if (!name) return alert("Nhập tên món trước khi bấm AI ước lượng.");
  if (!key) return alert("Chưa có Gemini API Key cho tài khoản này.");

  if (hintEl) hintEl.textContent = "Đang hỏi Gemini ước lượng dinh dưỡng...";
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
    const parsed = safeParse(data.candidates?.[0]?.content?.parts?.[0]?.text || "{}", {});

    document.getElementById("manual-cal").value = Math.round(Number(parsed.cal) || 0);
    document.getElementById("manual-pro").value = Math.round(Number(parsed.protein) || 0);
    document.getElementById("manual-carb").value = Math.round(Number(parsed.carb) || 0);
    document.getElementById("manual-fat").value = Math.round(Number(parsed.fat) || 0);
    document.getElementById("manual-cal").dataset.manualEdited = "1";
    if (hintEl) hintEl.textContent = "AI đã điền Kcal & Macro — kiểm tra lại rồi bấm Thêm vào nhật ký.";
  } catch (err) {
    if (hintEl) hintEl.textContent = `Không ước lượng được: ${err.message}`;
  }
});

document.getElementById("add-manual-btn")?.addEventListener("click", () => {
  const name = document.getElementById("manual-name").value.trim();
  const meal = document.getElementById("manual-meal").value;
  const cal = Number(document.getElementById("manual-cal").value);
  const pro = Number(document.getElementById("manual-pro").value) || 0;
  const carb = Number(document.getElementById("manual-carb").value) || 0;
  const fat = Number(document.getElementById("manual-fat").value) || 0;

  if (!name || !cal) return alert("Nhập tối thiểu tên món và số calo.");

  getItems().push({ name, meal, cal, protein: pro, carb, fat });
  customFoods[name.toLowerCase()] = { unit: "phần", base: 1, cal, pro, carb, fat, cat: "custom" };
  localStorage.setItem(CUSTOM_FOOD_KEY, JSON.stringify(customFoods));
  rebuildDatalist();

  saveState();
  renderLog();
  ["manual-name", "manual-grams", "manual-cal", "manual-pro", "manual-carb", "manual-fat"].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.value = "";
      delete el.dataset.manualEdited;
    }
  });
});

// 4. Nhật ký, Nước, Tập luyện, Lặp lại hôm qua
document.getElementById("meals-container")?.addEventListener("click", e => {
  if (!e.target.classList.contains("del-btn")) return;
  getItems().splice(Number(e.target.dataset.i), 1);
  saveState();
  renderLog();
});

document.getElementById("clear-day-btn")?.addEventListener("click", () => {
  if (!confirm("Xóa toàn bộ món ăn của ngày đang chọn?")) return;
  state.byDate[getCurrentDate()] = [];
  saveState();
  renderLog();
});

document.getElementById("repeat-yesterday-btn")?.addEventListener("click", () => {
  const cur = new Date(getCurrentDate() + "T00:00:00");
  cur.setDate(cur.getDate() - 1);
  const prevIso = cur.toISOString().slice(0, 10);
  const prevItems = state.byDate[prevIso] || [];
  if (!prevItems.length) return alert("Hôm qua chưa có món nào để lặp lại.");
  state.byDate[getCurrentDate()] = [...getItems(), ...prevItems.map(x => ({ ...x }))];
  saveState();
  renderLog();
});

document.getElementById("water-add-btn")?.addEventListener("click", () => {
  const d = getCurrentDate();
  state.water[d] = (Number(state.water[d]) || 0) + 250;
  saveState();
  renderExtras();
});

document.getElementById("water-reset-btn")?.addEventListener("click", () => {
  state.water[getCurrentDate()] = 0;
  saveState();
  renderExtras();
});

document.getElementById("save-workout-btn")?.addEventListener("click", () => {
  state.workouts[getCurrentDate()] = Math.max(0, Number(document.getElementById("workout-input").value) || 0);
  saveState();
  renderExtras();
});

// Backup JSON & Đổi mật khẩu cục bộ
document.getElementById("export-json-btn")?.addEventListener("click", () => {
  const payload = { user: currentUser, exportedAt: new Date().toISOString(), state, customFoods };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `calo-ai-${currentUser}-${getCurrentDate()}.json`;
  a.click();
  URL.revokeObjectURL(url);
});

document.getElementById("import-json-input")?.addEventListener("change", async e => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (!data.state || typeof data.state !== "object") throw new Error("File JSON không hợp lệ");
    state = { ...defaultState, ...data.state };
    state.byDate = state.byDate || {};
    state.water = state.water || {};
    state.workouts = state.workouts || {};
    if (data.customFoods && typeof data.customFoods === "object") {
      customFoods = { ...customFoods, ...data.customFoods };
      localStorage.setItem(CUSTOM_FOOD_KEY, JSON.stringify(customFoods));
    }
    saveState();
    rebuildDatalist();
    hydrateProfileForm();
    renderPlan();
    renderLog();
    alert("Đã nhập dữ liệu thành công.");
  } catch (err) {
    alert("Lỗi nhập JSON: " + err.message);
  }
  e.target.value = "";
});

document.getElementById("change-pw-btn")?.addEventListener("click", async () => {
  const nextPw = prompt("Nhập mật khẩu / PIN mới (tối thiểu 4 ký tự):");
  if (!nextPw || nextPw.length < 4) return alert("Mật khẩu phải từ 4 ký tự.");
  const users = safeParse(localStorage.getItem(USERS_KEY), {}) || {};
  if (!users[currentUser]) return alert("Tài khoản khách không có mật khẩu để đổi.");
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(nextPw));
  users[currentUser].pwHash = Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
  alert("Đã cập nhật mật khẩu cục bộ.");
});

datePicker?.addEventListener("change", renderLog);

rebuildDatalist();
hydrateProfileForm();
renderPlan();
renderLog();
(() => {
  const RECENT_KEY = `calo_recent_foods_${currentUser}`;
  let recentFoods = safeParse(localStorage.getItem(RECENT_KEY), []) || [];
  let searchScope = "all";

  // Toast thay alert cho các thao tác thường gặp
  window.showToast = (msg) => {
    const wrap = document.getElementById("toast-wrap");
    if (!wrap) return;
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => el.remove(), 2200);
  };

  // Bottom Nav chuyển tab (vẫn giữ "all" nếu muốn xem tất cả)
  function switchTab(tab) {
    document.querySelectorAll("section.card[data-tab]").forEach(sec => {
      sec.hidden = tab !== "all" && sec.dataset.tab !== tab;
    });
    document.querySelectorAll("#bottom-nav .nav-btn").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.target === tab);
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  document.getElementById("bottom-nav")?.addEventListener("click", e => {
    const btn = e.target.closest(".nav-btn");
    if (btn?.dataset.target) switchTab(btn.dataset.target);
  });

  // Search box thay datalist
  const nameInput = document.getElementById("manual-name");
  const resultsEl = document.getElementById("food-search-results");

  function renderSearchResults() {
    if (!nameInput || !resultsEl) return;
    const q = nameInput.value.trim().toLowerCase();
    const cat = document.getElementById("food-cat-filter")?.value || "all";
    const merged = getMergedDB();

    let entries = [];
    if (searchScope === "recent") {
      entries = recentFoods
        .map(k => [k, merged[k]])
        .filter(([, v]) => Boolean(v));
    } else if (searchScope === "custom") {
      entries = Object.entries(customFoods);
    } else {
      entries = Object.entries(merged);
    }

    entries = entries.filter(([name, entry]) => {
      const catOk = cat === "all" || (cat === "custom" ? Boolean(customFoods[name]) : getFoodCategory(name, entry) === cat);
      const qOk = !q || name.includes(q);
      return catOk && qOk;
    }).slice(0, 12);

    if (!entries.length && !q) {
      resultsEl.hidden = true;
      return;
    }

    resultsEl.hidden = false;
    resultsEl.innerHTML = entries.length
      ? entries.map(([name, info]) => `
          <button type="button" class="search-item" data-name="${name}">
            <span><strong>${name}</strong> <small>(${info.base} ${info.unit})</small></span>
            <strong>${Math.round(info.cal)} kcal</strong>
          </button>
        `).join("")
      : `<div class="note">Không có món khớp — bấm "AI ước lượng" để tính nhanh.</div>`;
  }

  document.getElementById("search-tabs")?.addEventListener("click", e => {
    const btn = e.target.closest(".chip-btn");
    if (!btn) return;
    searchScope = btn.dataset.scope;
    document.querySelectorAll("#search-tabs .chip-btn").forEach(b => b.classList.toggle("active", b === btn));
    renderSearchResults();
  });

  nameInput?.addEventListener("focus", renderSearchResults);
  nameInput?.addEventListener("input", renderSearchResults);

  resultsEl?.addEventListener("click", e => {
    const item = e.target.closest(".search-item");
    if (!item) return;
    nameInput.value = item.dataset.name;
    resultsEl.hidden = true;
    applyManualAutoCalc();
    showToast(`Đã chọn ${item.dataset.name}`);
  });

  document.addEventListener("click", e => {
    if (!e.target.closest("#manual-name, #food-search-results, #search-tabs") && resultsEl) {
      resultsEl.hidden = true;
    }
  });

  // Lưu lịch sử gần đây khi thêm món
  document.getElementById("add-manual-btn")?.addEventListener("click", () => {
    const name = (nameInput?.value || "").trim().toLowerCase();
    if (!name) return;
    recentFoods = [name, ...recentFoods.filter(x => x !== name)].slice(0, 15);
    localStorage.setItem(RECENT_KEY, JSON.stringify(recentFoods));
    showToast("Đã thêm món vào nhật ký");
  });

  // Mở mặc định tab Hôm nay để nhìn thấy tổng quan ngay
  switchTab("today");
})();
(() => {
  const profileSection = document.querySelector('section.card[data-tab="profile"]');
  const changePwBtn = document.getElementById("change-pw-btn");
  const exportBtn = document.getElementById("export-json-btn");
  const importInput = document.getElementById("import-json-input");

  if (profileSection && changePwBtn && exportBtn && importInput) {
    const importLabel = importInput.closest("label.file-btn");
    const oldRow = changePwBtn.closest(".row-between");
    const oldNote = Array.from(profileSection.querySelectorAll("p.note")).pop();

    const accountCard = document.createElement("section");
    accountCard.className = "card account-card";
    accountCard.dataset.tab = "profile";
    accountCard.innerHTML = `
      <h2>Tài khoản &amp; Sao lưu</h2>
      <div class="account-actions" id="account-actions-slot"></div>
      <p class="note" style="margin-top:10px;">
        Dữ liệu lưu cục bộ theo tài khoản <strong>${currentUser}</strong>. Nên xuất JSON định kỳ trước khi đổi trình duyệt.
      </p>
    `;

    const slot = accountCard.querySelector("#account-actions-slot");
    const leftGroup = document.createElement("div");
    leftGroup.style.display = "flex";
    leftGroup.style.gap = "8px";
    leftGroup.appendChild(changePwBtn);

    const rightGroup = document.createElement("div");
    rightGroup.style.display = "flex";
    rightGroup.style.gap = "8px";
    rightGroup.appendChild(exportBtn);
    if (importLabel) rightGroup.appendChild(importLabel);

    slot.append(leftGroup, rightGroup);
    profileSection.insertAdjacentElement("afterend", accountCard);

    oldRow?.remove();
    if (oldNote && oldNote.textContent.includes("lưu cục bộ")) oldNote.remove();
  }

  const nav = document.getElementById("bottom-nav");
  const syncAria = () => {
    nav?.querySelectorAll(".nav-btn").forEach(btn => {
      if (btn.classList.contains("active")) {
        btn.setAttribute("aria-current", "page");
      } else {
        btn.removeAttribute("aria-current");
      }
    });
  };
  nav?.addEventListener("click", () => setTimeout(syncAria, 0));
  syncAria();
})();
