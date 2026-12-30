const LEGACY_STORE_KEY = "calo_ai_surplus_v1";
const LEGACY_V2_KEY = "calo_ai_surplus_v2";
const LEGACY_KEY_STORAGE = "gemini_api_key_demo";
const USERS_KEY = "calo_ai_surplus_users_v1";
const SESSION_KEY = "calo_ai_surplus_session_v1";

const MODEL_NAME = "gemini-3.5-flash-lite";
const MEAL_ORDER = ["Sáng", "Trưa", "Tối", "Phụ"];
const CIRCUMFERENCE = 2 * Math.PI * 56;

const GOAL_CONFIG = {
  cut_mild:    { delta: -300, label: "Giảm cân nhẹ",       defaultPro: 2.0 },
  cut_steady:  { delta: -500, label: "Giảm cân đều",      defaultPro: 2.1 },
  recomp:      { delta: 0,    label: "Tăng cơ / Recomp",  defaultPro: 2.0 },
  lean_bulk:   { delta: 250,  label: "Tăng cơ nạc",       defaultPro: 1.9 },
  steady_gain: { delta: 400,  label: "Tăng cân đều",      defaultPro: 1.8 },
  fast_gain:   { delta: 600,  label: "Tăng nhanh",        defaultPro: 1.8 }
};

const defaultState = { profile: null, byDate: {}, workouts: {} };

let currentUser = localStorage.getItem(SESSION_KEY) || "khach";
let authMode = "login";
let state = defaultState;
let currentImageBase64 = "";
let currentImageMime = "image/jpeg";

const datePicker = document.getElementById("date-picker");
datePicker.value = new Date().toISOString().slice(0, 10);
const apiKeyInput = document.getElementById("api-key");

function userStoreKey(u) { return `calo_ai_surplus_v2_${u}`; }
function userApiKey(u) { return `gemini_api_key_${u}`; }

function loadUsers() {
  try { return JSON.parse(localStorage.getItem(USERS_KEY) || "{}"); } catch { return {}; }
}
function saveUsers(users) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

async function hashPassword(pw) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(pw));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
}

function migrateLegacyToGuest() {
  const guestKey = userStoreKey("khach");
  if (!localStorage.getItem(guestKey)) {
    const raw = localStorage.getItem(LEGACY_V2_KEY) || localStorage.getItem(LEGACY_STORE_KEY);
    if (raw) {
      try {
        const parsed = { ...defaultState, ...(JSON.parse(raw) || {}) };
        localStorage.setItem(guestKey, JSON.stringify(parsed));
      } catch {}
    }
  }
  const guestApi = userApiKey("khach");
  if (!localStorage.getItem(guestApi) && localStorage.getItem(LEGACY_KEY_STORAGE)) {
    localStorage.setItem(guestApi, localStorage.getItem(LEGACY_KEY_STORAGE));
  }
}

function loadUserState(username) {
  const raw = localStorage.getItem(userStoreKey(username));
  if (!raw) return { profile: null, byDate: {}, workouts: {} };
  try { return { ...defaultState, ...(JSON.parse(raw) || {}) }; } catch { return { profile: null, byDate: {}, workouts: {} }; }
}

function saveState() {
  localStorage.setItem(userStoreKey(currentUser), JSON.stringify(state));
}

function renderAuthBar() {
  const users = loadUsers();
  const isLoggedIn = Boolean(currentUser && users[currentUser]);
  document.getElementById("auth-logged-in").hidden = !isLoggedIn;
  document.getElementById("auth-forms").hidden = isLoggedIn;
  if (isLoggedIn) {
    document.getElementById("current-user-name").textContent = currentUser;
  }
  apiKeyInput.value = localStorage.getItem(userApiKey(currentUser)) || "";
}

document.querySelectorAll(".auth-tab").forEach(tab => {
  tab.onclick = () => {
    document.querySelectorAll(".auth-tab").forEach(t => t.classList.remove("active"));
    tab.classList.add("active");
    authMode = tab.dataset.auth;
    document.getElementById("auth-submit-btn").textContent = authMode === "login" ? "Đăng nhập" : "Tạo tài khoản";
    document.getElementById("auth-msg").textContent = "";
  };
});

document.getElementById("auth-submit-btn").onclick = async () => {
  const username = document.getElementById("auth-username").value.trim().toLowerCase();
  const password = document.getElementById("auth-password").value;
  const msg = document.getElementById("auth-msg");

  if (!/^[a-z0-9_-]{3,24}$/.test(username)) {
    msg.textContent = "Tên đăng nhập 3–24 ký tự (chữ thường, số, _, -).";
    return;
  }
  if (password.length < 4) {
    msg.textContent = "Mật khẩu / PIN tối thiểu 4 ký tự.";
    return;
  }

  const users = loadUsers();
  const pwHash = await hashPassword(password);

  if (authMode === "register") {
    if (users[username]) {
      msg.textContent = "Tên đăng nhập này đã tồn tại.";
      return;
    }
    users[username] = { pwHash, createdAt: new Date().toISOString() };
    saveUsers(users);
    currentUser = username;
    localStorage.setItem(SESSION_KEY, username);
    state = loadUserState(username);
    saveState();
    document.getElementById("auth-password").value = "";
    msg.textContent = "";
    renderAll();
    return;
  }

  if (!users[username] || users[username].pwHash !== pwHash) {
    msg.textContent = "Sai tên đăng nhập hoặc mật khẩu.";
    return;
  }

  currentUser = username;
  localStorage.setItem(SESSION_KEY, username);
  state = loadUserState(username);
  document.getElementById("auth-password").value = "";
  msg.textContent = "";
  renderAll();
};

document.getElementById("logout-btn").onclick = () => {
  localStorage.removeItem(SESSION_KEY);
  currentUser = "khach";
  state = loadUserState(currentUser);
  renderAll();
};

document.getElementById("save-key-btn").onclick = () => {
  localStorage.setItem(userApiKey(currentUser), apiKeyInput.value.trim());
  alert(`Đã lưu API key cho tài khoản "${currentUser}".`);
};

function getItems(d = datePicker.value) { return (state.byDate[d] ??= []); }
function getBurned(d = datePicker.value) { return Number(state.workouts?.[d]) || 0; }

function formatHeaderDate(iso) {
  const dt = new Date(iso + "T00:00:00");
  const today = new Date().toISOString().slice(0, 10);
  const label = `${dt.getDate()} Tháng ${dt.getMonth() + 1}`;
  document.getElementById("header-title").textContent = iso === today ? `Hôm nay, ${label}` : label;
}

function renderDayStrip() {
  const strip = document.getElementById("day-strip");
  strip.innerHTML = "";
  const base = new Date(datePicker.value + "T00:00:00");
  for (let offset = -3; offset <= 3; offset++) {
    const d = new Date(base);
    d.setDate(base.getDate() + offset);
    const iso = d.toISOString().slice(0, 10);
    const hasData = (state.byDate[iso] || []).length > 0;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `day-pill ${iso === datePicker.value ? "active" : ""}`;
    btn.innerHTML = `<span>${d.getDate()}</span><span class="day-dot" style="opacity:${hasData ? 1 : 0}"></span>`;
    btn.onclick = () => { datePicker.value = iso; renderAll(); };
    strip.appendChild(btn);
  }
}

function setMacro(textId, barId, cur, target) {
  document.getElementById(textId).textContent = `${Math.round(cur)}/${target || 0}g`;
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
    col.innerHTML = `
      <span class="week-val">${d.total || ""}</span>
      <div class="week-bar ${hit ? (isCut ? "cut" : "hit") : ""}" style="height:${h}%"></div>
      <span class="week-label">${d.label}</span>
    `;
    chart.appendChild(col);
  });
}

function renderPlan() {
  const p = state.profile;
  if (!p) {
    ["tdee-val", "target-val", "pro-val", "gain-val"].forEach(id => {
      document.getElementById(id).textContent = id === "pro-val" ? "0g" : "0";
    });
    document.getElementById("diet-label").textContent = "Cân bằng";
    document.getElementById("macro-note").textContent = "";
    return;
  }
  const delta = Number(p.delta) || 0;
  const weeklyKg = Number(((delta * 7) / 7700).toFixed(2));
  const sign = weeklyKg > 0 ? "+" : "";

  document.getElementById("tdee-val").textContent = p.tdee;
  document.getElementById("target-val").textContent = p.target;
  document.getElementById("pro-val").textContent = `${p.proteinG}g`;
  document.getElementById("gain-val").textContent = `${sign}${weeklyKg} kg`;
  document.getElementById("diet-label").textContent = p.modeLabel || "Cân bằng";
  document.getElementById("macro-note").textContent =
    `Điều chỉnh ${delta >= 0 ? "+" : ""}${delta} kcal/ngày · Ước tính ${sign}${weeklyKg} kg/tuần`;
}

function renderLog() {
  const items = getItems();
  const burned = getBurned();
  document.getElementById("workout-input").value = burned || "";

  let eaten = 0, pro = 0, carb = 0, fat = 0;
  items.forEach(it => {
    eaten += Number(it.cal) || 0;
    pro += Number(it.protein) || 0;
    carb += Number(it.carb) || 0;
    fat += Number(it.fat) || 0;
  });

  const p = state.profile;
  const baseTarget = p?.target || 0;
  const need = baseTarget + burned;
  const remain = need - eaten;
  const isCut = (p?.delta || 0) < 0;

  document.getElementById("ring-eaten").textContent = Math.round(eaten);
  document.getElementById("stat-target").textContent = Math.round(need);
  document.getElementById("remain-label").textContent = isCut ? "Dư so với cut" : "Còn lại";
  document.getElementById("stat-remain").textContent = Math.round(remain);
  document.getElementById("stat-burned").textContent = Math.round(burned);

  const ratio = need ? Math.min(1, eaten / need) : 0;
  document.getElementById("ring-fill").style.strokeDashoffset = CIRCUMFERENCE * (1 - ratio);

  setMacro("m-carb-text", "m-carb-bar", carb, p?.carbG || 0);
  setMacro("m-pro-text", "m-pro-bar", pro, p?.proteinG || 0);
  setMacro("m-fat-text", "m-fat-bar", fat, p?.fatG || 0);
  setMacro("m-fiber-text", "m-fiber-bar", items.length * 4, 30);

  const container = document.getElementById("meals-container");
  container.innerHTML = "";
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
  if (!items.length) container.innerHTML = `<p class="note">Chưa có món nào trong ngày này.</p>`;
}

function renderAll() {
  renderAuthBar();
  formatHeaderDate(datePicker.value);
  renderDayStrip();
  renderPlan();
  renderLog();
  renderWeekChart();
}

document.querySelectorAll(".seg-btn").forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll(".seg-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    const isWeek = btn.dataset.view === "week";
    document.getElementById("view-day").hidden = isWeek;
    document.getElementById("view-week").hidden = !isWeek;
  };
});

document.getElementById("goal-mode").onchange = (e) => {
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
  const weeklyGainKg = Number(((cfg.delta * 7) / 7700).toFixed(2));

  state.profile = { weight, tdee, target, delta: cfg.delta, proteinG, carbG, fatG, weeklyGainKg, modeLabel: cfg.label };
  saveState();
  renderAll();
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
  ["manual-name", "manual-cal", "manual-pro", "manual-carb", "manual-fat"].forEach(id => (document.getElementById(id).value = ""));
  renderAll();
};

document.getElementById("save-workout-btn").onclick = () => {
  state.workouts[datePicker.value] = Math.max(0, Number(document.getElementById("workout-input").value) || 0);
  saveState();
  renderLog();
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

document.getElementById("photo-input").onchange = async (e) => {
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
      renderAll();
    };
  } catch (err) {
    box.innerHTML = `Không phân tích được ảnh: <strong>${err.message}</strong>`;
  }
};

document.getElementById("meals-container").onclick = (e) => {
  if (!e.target.classList.contains("del-btn")) return;
  getItems().splice(Number(e.target.dataset.i), 1);
  saveState();
  renderAll();
};

document.getElementById("clear-day-btn").onclick = () => {
  if (!confirm("Xóa toàn bộ món ăn của ngày đang chọn?")) return;
  state.byDate[datePicker.value] = [];
  saveState();
  renderAll();
};

datePicker.onchange = renderAll;

migrateLegacyToGuest();
state = loadUserState(currentUser);
renderAll();
