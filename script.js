const STORE_KEY = "calo_ai_surplus_v1";
const KEY_STORAGE = "gemini_api_key_demo";

const defaultState = {
  profile: null,
  byDate: {}
};

let state = JSON.parse(localStorage.getItem(STORE_KEY) || "null") || defaultState;
let currentImageBase64 = "";
let currentImageMime = "image/jpeg";
let lastAnalysis = null;

const datePicker = document.getElementById("date-picker");
datePicker.value = new Date().toISOString().slice(0, 10);

const apiKeyInput = document.getElementById("api-key");
apiKeyInput.value = localStorage.getItem(KEY_STORAGE) || "";

document.getElementById("save-key-btn").onclick = () => {
  localStorage.setItem(KEY_STORAGE, apiKeyInput.value.trim());
  alert("Đã lưu API key cục bộ trên trình duyệt này.");
};

function getItems() {
  const d = datePicker.value;
  if (!state.byDate[d]) state.byDate[d] = [];
  return state.byDate[d];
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

function renderLog() {
  const items = getItems();
  const list = document.getElementById("food-list");
  list.innerHTML = "";
  let total = 0;

  items.forEach((item, idx) => {
    total += item.cal;
    const li = document.createElement("li");
    li.innerHTML = `
      <span>${item.name} — <strong>${item.cal} kcal</strong> <small>(P:${item.protein || 0}g C:${item.carb || 0}g F:${item.fat || 0}g)</small></span>
      <button type="button" class="del-btn" data-i="${idx}">Xóa</button>
    `;
    list.appendChild(li);
  });

  document.getElementById("total-cal").textContent = total;
  const target = state.profile?.target || 0;
  const bar = document.getElementById("progress-bar");
  const diffEl = document.getElementById("diff-text");

  if (!target) {
    bar.style.width = "0%";
    diffEl.textContent = "Chưa đặt mục tiêu";
    return;
  }

  const pct = Math.round((total / target) * 100);
  bar.style.width = `${Math.min(pct, 100)}%`;
  bar.classList.toggle("over", total > target);

  const remain = target - total;
  diffEl.textContent = remain >= 0
    ? `Còn thiếu ${remain} kcal để đạt surplus (${pct}%)`
    : `Đã vượt mục tiêu +${Math.abs(remain)} kcal (${pct}%)`;
}

document.getElementById("calc-btn").onclick = () => {
  const weight = Number(document.getElementById("weight").value);
  const height = Number(document.getElementById("height").value);
  const age = Number(document.getElementById("age").value);
  Trả về DUY NHẤT JSON hợp lệ theo cấu trúc:
{
  "dish_summary": "tên bữa ăn ngắn gọn",
  "items": [{"name": "tên món", "cal": 0, "protein": 0, "carb": 0, "fat": 0}],
  "total_cal": 0,
  "confidence": "thấp/trung bình/cao",
  "note": "lưu ý khẩu phần ngắn"
}`.trim();

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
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
    lastAnalysis = parsed;

    const rows = (parsed.items || []).map(it =>
      `<div class="ai-item"><span>${it.name}</span><strong>${it.cal} kcal</strong></div>`
    ).join("");

    resultBox.innerHTML = `
      <div><strong>${parsed.dish_summary || "Món ăn"}</strong> (Độ tin cậy: ${parsed.confidence || "trung bình"})</div>
      ${rows}
      <p style="margin:8px 0 6px;"><strong>Tổng ước tính: ${parsed.total_cal || 0} kcal</strong></p>
      <p class="note">${parsed.note || ""}</p>
      <button type="button" id="apply-ai-btn">Thêm tổng vào nhật ký hôm nay</button>
    `;

    document.getElementById("apply-ai-btn").onclick = () => {
      const items = getItems();
      const sumP = (parsed.items || []).reduce((s, x) => s + (Number(x.protein) || 0), 0);
      const sumC = (parsed.items || []).reduce((s, x) => s + (Number(x.carb) || 0), 0);
      const sumF = (parsed.items || []).reduce((s, x) => s + (Number(x.fat) || 0), 0);
      items.push({
        name: `[AI] ${parsed.dish_summary || "Bữa ăn"}`,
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

document.getElementById("food-list").onclick = (e) => {
  if (!e.target.classList.contains("del-btn")) return;
  getItems().splice(Number(e.target.dataset.i), 1);
  saveState();
  renderLog();
};

document.getElementById("clear-day-btn").onclick = () => {
  state.byDate[datePicker.value] = [];
  saveState();
  renderLog();
};

datePicker.onchange = renderLog;

renderPlan();
renderLog();
