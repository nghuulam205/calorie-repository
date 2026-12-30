const LEGACY_STORE_KEY = "calo_ai_surplus_v1";
const STORE_KEY = "calo_ai_surplus_v2";
const KEY_STORAGE = "gemini_api_key_demo";
const MODEL_NAME = "gemini-3.5-flash-lite";
const MEAL_ORDER = ["Sáng", "Trưa", "Tối", "Phụ"];

const defaultState = {
  profile: null,
  byDate: {}
};

function loadInitialState() {
  const v2 = localStorage.getItem(STORE_KEY);
  if (v2) return JSON.parse(v2) || defaultState;

  const v1 = localStorage.getItem(LEGACY_STORE_KEY);
  if (v1) {
    const parsed = JSON.parse(v1) || defaultState;
    localStorage.setItem(STORE_KEY, JSON.stringify(parsed));
    return parsed;
  }
  return defaultState;
}

let state = loadInitialState();
let currentImageBase64 = "";
let currentImageMime = "image/jpeg";

const datePicker = document.getElementById("date-picker");
datePicker.value = new Date().toISOString().slice(0, 10);

const apiKeyInput = document.getElementById("api-key");
apiKeyInput.value = localStorage.getItem(KEY_STORAGE) || "";

document.getElementById("save-key-btn").onclick = () => {
  localStorage.setItem(KEY_STORAGE, apiKeyInput.value.trim());
  alert("Đã lưu API key cục bộ trên trình duyệt này.");
};

function getItems(dateStr = datePicker.value) {
  if (!state.byDate[dateStr]) state.byDate[dateStr] = [];
  return state.byDate[dateStr];
}

function saveState() {
  localStorage.setItem(STORE_KEY, JSON.stringify(state));
}

function renderPlan() {
  const p = state.profile;
  if (!p) return;
  document.getElementById("tdee-val").textContent = p.tdee;
  document.getElementById("target-val").textContent = p.target;
  document.getElementById("pro-val").textContent = `${p.proteinG}g`;
  document.getElementById("gain-val").textContent = `+${p.weeklyGainKg} kg`;
  document.getElementById("macro-note").textContent =
    `Dư +${p.surplus} kcal/ngày → Gợi ý Macro: ${p.proteinG}g Protein · ${p.carbG}g Carb · ${p.fatG}g Fat (ước lượng tham khảo).`;
}

function updateMacroBar(idText, idBar, current, target) {
  document.getElementById(idText).textContent = `${Math.round(current)} / ${target || 0}g`;
  const pct = target ? Math.min(100, Math.round((current / target) * 100)) : 0;
  document.getElementById(idBar).style.width = `${pct}%`;
}

function renderWeekChart() {
  const chart = document.getElementById("week-chart");
  chart.innerHTML = "";
  const days = [];
  const baseDate = new Date(datePicker.value + "T00:00:00");

  for (let i = 6; i >= 0; i--) {
    const d = new Date(baseDate);
    d.setDate(baseDate.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const items = state.byDate[key] || [];
    const total = items.reduce((s, x) => s + (Number(x.cal) || 0), 0);
    days.push({ label: `${d.getDate()}/${d.getMonth() + 1}`, total });
  }

  const target = state.profile?.target || 0;
  const maxVal = Math.max(target || 2000, ...days.map(x => x.total), 1000);

  days.forEach(d => {
    const h = Math.round((d.total / maxVal) * 100);
    const col = document.createElement("div");
    col.className = "week-bar-col";
    col.innerHTML = `
      <span class="week-val">${d.total > 0 ? d.total : ""}</span>
      <div class="week-bar ${target && d.total >= target ? "hit" : ""}" style="height:${h}%"></div>
      <span class="week-label">${d.label}</span>
    `;
    chart.appendChild(col);
  });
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
    const mealItems = items
      .map((item, idx) => ({ item, idx }))
      .filter(x => (x.item.meal || "Trưa") === mealName);
    if (!mealItems.length) return;

    const mealSum = mealItems.reduce((s, x) => s + (Number(x.item.cal) || 0), 0);
    const group = document.createElement("div");
    group.className = "meal-group";
    group.innerHTML = `<div class="meal-header"><span>Bữa ${mealName}</span><span>${mealSum} kcal</span></div>`;

    const ul = document.createElement("ul");
    ul.className = "food-list";
    mealItems.forEach(({ item, idx }) => {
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
    container.innerHTML = `<p class="note" style="margin:4px 0;">Chưa có món ăn nào trong ngày này.</p>`;
  }

  document.getElementById("total-cal").textContent = Math.round(totalCal);
  const p = state.profile;
  const bar = document.getElementById("progress-bar");
  const diffEl = document.getElementById("diff-text");

  if (!p?.target) {
    bar.style.width = "0%";
    diffEl.textContent = "Chưa đặt mục tiêu";
    updateMacroBar("m-pro-text", "m-pro-bar", totalP, 0);
    updateMacroBar("m-carb-text", "m-carb-bar", totalC, 0);
    updateMacroBar("m-fat-text", "m-fat-bar", totalF, 0);
  } else {
    const pct = Math.round((totalCal / p.target) * 100);
    bar.style.width = `${Math.min(pct, 100)}%`;
    bar.classList.toggle("over", totalCal > p.target);
    const remain = p.target - Math.round(totalCal);
    diffEl.textContent = remain >= 0
      ? `Còn thiếu ${remain} kcal để đạt surplus (${pct}%)`
      : `Đã vượt mục tiêu +${Math.abs(remain)} kcal (${pct}%)`;

    updateMacroBar("m-pro-text", "m-pro-bar", totalP, p.proteinG);
    updateMacroBar("m-carb-text", "m-carb-bar", totalC, p.carbG);
    updateMacroBar("m-fat-text", "m-fat-bar", totalF, p.fatG);
  }

  renderWeekChart();
}

document.getElementById("calc-btn").onclick = () => {
  const weight = Number(document.getElementById("weight").value);
  const height = Number(document.getElementById("height").value);
  const age = Number(document.getElementById("age").value);
  const gender = document.getElementById("gender").value;
  const activity = Number(document.getElementById("activity").value);
  const mode = document.getElementById("goal-mode").value;
  const proPerKg = Number(document.getElementById("protein-per-kg").value);

  if (!weight || !height || !age) {
    alert("Nhập đủ cân nặng, chiều cao, tuổi.");
    return;
  }

  const bmr = 10 * weight + 6.25 * height - 5 * age + (gender === "male" ? 5 : -161);
  const tdee = Math.round(bmr * activity);
  const surplusMap = { lean_bulk: 250, steady_gain: 400, fast_gain: 600 };
  const surplus = surplusMap[mode] || 400;
  const target = tdee + surplus;

  const proteinG = Math.round(weight * proPerKg);
  const fatG = Math.round(weight * 0.9);
  const carbG = Math.max(0, Math.round((target - proteinG * 4 - fatG * 9) / 4));
  const weeklyGainKg = Number(((surplus * 7) / 7700).toFixed(2));

  state.profile = { weight, tdee, target, surplus, proteinG, carbG, fatG, weeklyGainKg };
  saveState();
  renderPlan();
  renderLog();
};

document.getElementById("add-manual-btn").onclick = () => {
  const name = document.getElementById("manual-name").value.trim();
  const meal = document.getElementById("manual-meal").value;
  const cal = Number(document.getElementById("manual-cal").value);
  const protein = Number(document.getElementById("manual-pro").value) || 0;
  const carb = Number(document.getElementById("manual-carb").value) || 0;
  const fat = Number(document.getElementById("manual-fat").value) || 0;

  if (!name || !cal) {
    alert("Nhập tối thiểu tên món và số calo.");
    return;
  }

  getItems().push({ name, meal, cal, protein, carb, fat });
  saveState();
  renderLog();

  ["manual-name", "manual-cal", "manual-pro", "manual-carb", "manual-fat"].forEach(id => {
    document.getElementById(id).value = "";
  });
};

function compressImageToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const maxSide = 1024;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
        resolve({ base64: dataUrl.split(",")[1], mime: "image/jpeg", previewUrl: dataUrl });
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
  const compressed = await compressImageToBase64(file);
  currentImageBase64 = compressed.base64;
  currentImageMime = compressed.mime;

  document.getElementById("preview-img").src = compressed.previewUrl;
  document.getElementById("preview-wrap").hidden = false;
  document.getElementById("analyze-btn").disabled = false;
};

document.getElementById("analyze-btn").onclick = async () => {
  const apiKey = apiKeyInput.value.trim();
  if (!apiKey) {
    alert("Bạn cần nhập Gemini API Key trước khi phân tích ảnh.");
    return;
  }
  if (!currentImageBase64) return;

  const hint = document.getElementById("portion-hint").value.trim();
  const resultBox = document.getElementById("ai-result");
  resultBox.hidden = false;
  resultBox.innerHTML = "Đang nhận diện món ăn và ước lượng calo...";

  const prompt = [
    `Phân tích ảnh món ăn này (ghi chú khẩu phần: "${hint || "không có"}").`,
    "Trả về DUY NHẤT JSON hợp lệ theo cấu trúc:",
    '{"dish_summary":"tên bữa ăn ngắn gọn","items":[{"name":"tên món","cal":0,"protein":0,"carb":0,"fat":0}],"total_cal":0,"confidence":"thấp/trung bình/cao","note":"lưu ý khẩu phần ngắn"}'
  ].join("\n");

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL_NAME}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{
            parts: [
              { text: prompt },
              { inline_data: { mime_type: currentImageMime, data: currentImageBase64 } }
            ]
          }],
          generationConfig: { responseMimeType: "application/json" }
        })
      }
    );

    const data = await res.json();
    if (!res.ok) throw new Error(data.error?.message || "Lỗi gọi API");

    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
    const parsed = JSON.parse(rawText);

    const rows = (parsed.items || []).map(it =>
      `<div class="ai-item"><span>${it.name}</span><strong>${it.cal} kcal</strong></div>`
    ).join("");

    resultBox.innerHTML = `
      <div><strong>${parsed.dish_summary || "Món ăn"}</strong> (Độ tin cậy: ${parsed.confidence || "trung bình"})</div>
      ${rows}
      <p style="margin:8px 0 4px;"><strong>Tổng ước tính: ${parsed.total_cal || 0} kcal</strong></p>
      <p class="note" style="margin:0;">${parsed.note || ""}</p>
      <div class="ai-actions">
        <select id="ai-meal-select">
          <option value="Sáng">Bữa sáng</option>
          <option value="Trưa" selected>Bữa trưa</option>
          <option value="Tối">Bữa tối</option>
          <option value="Phụ">Bữa phụ</option>
        </select>
        <button type="button" id="apply-ai-btn" class="btn-primary">Thêm vào nhật ký</button>
      </div>
    `;

    document.getElementById("apply-ai-btn").onclick = () => {
      const meal = document.getElementById("ai-meal-select").value;
      const sumP = (parsed.items || []).reduce((s, x) => s + (Number(x.protein) || 0), 0);
      const sumC = (parsed.items || []).reduce((s, x) => s + (Number(x.carb) || 0), 0);
      const sumF = (parsed.items || []).reduce((s, x) => s + (Number(x.fat) || 0), 0);
      getItems().push({
        name: `[AI] ${parsed.dish_summary || "Bữa ăn"}`,
        meal,
        cal: Number(parsed.total_cal) || 0,
        protein: Math.round(sumP),
        carb: Math.round(sumC),
        fat: Math.round(sumF)
      });
      saveState();
      renderLog();
    };
  } catch (err) {
    resultBox.innerHTML = `Không phân tích được ảnh: <strong>${err.message}</strong>`;
  }
};

document.getElementById("meals-container").onclick = (e) => {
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
