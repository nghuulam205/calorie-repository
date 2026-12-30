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
  const age = Number(document.getElementById("age").value);const gender = document.getElementById("gender").value;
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
  const surplus = surplusMap[mode] || 350;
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
    `Phân tích ảnh món ăn này (ghi chú khẩu phần: "${hint || "không có"}").`,"Trả về DUY NHẤT JSON hợp lệ theo cấu trúc:",
    '{"dish_summary":"tên bữa ăn ngắn gọn","items":[{"name":"tên món","cal":0,"protein":0,"carb":0,"fat":0}],"total_cal":0,"confidence":"thấp/trung bình/cao","note":"lưu ý khẩu phần ngắn"}'
  ].join("\n");

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`,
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
