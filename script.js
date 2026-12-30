Phân tích ảnh món ăn này (ghi chú khẩu phần: "${hint || "không có"}").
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
