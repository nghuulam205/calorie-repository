(() => {
  const USERS_KEY = "calo_ai_surplus_users_v1";
  const CUSTOM_FOOD_KEY = `calo_custom_foods_${currentUser}`;
  const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

  state.water = state.water || {};
  state.workouts = state.workouts || {};

  let customFoods = JSON.parse(localStorage.getItem(CUSTOM_FOOD_KEY) || "{}");
  let aiController = null;

  const BASE_DB = typeof FOOD_DB !== "undefined" ? FOOD_DB : {};
  const EXTRA_DB = typeof EXTRA_FOOD_DB !== "undefined" ? EXTRA_FOOD_DB : {};

  function getMergedDB() {
    return { ...BASE_DB, ...EXTRA_DB, ...customFoods };
  }

  function rebuildDatalist() {
    const dl = document.getElementById("food-presets");
    const cat = document.getElementById("food-cat-filter")?.value || "all";
    if (!dl) return;
    dl.innerHTML = "";

    const source = cat === "custom" ? customFoods : getMergedDB();
    Object.entries(source)
      .filter(([name, entry]) => {
        if (cat === "all" || cat === "custom") return true;
        const detect = typeof detectFoodCategory === "function" ? detectFoodCategory(name, entry) : "all";
        return detect === cat;
      })
      .sort(([a], [b]) => a.localeCompare(b, "vi"))
      .forEach(([name]) => {
        const opt = document.createElement("option");
        opt.value = name;
        dl.appendChild(opt);
      });
  }

  window.matchFoodPreset = (rawName) => {
    const q = (rawName || "").trim().toLowerCase();
    if (!q) return null;
    const db = getMergedDB();
    if (db[q]) return db[q];
    const hit = Object.keys(db).find(k => q.includes(k));
    return hit ? db[hit] : null;
  };

  // Khôi phục thông số profile lên form TDEE
  function hydrateProfileForm() {
    const p = state.profile;
    if (!p) return;
    if (p.weight) document.getElementById("weight").value = p.weight;
    if (p.height) document.getElementById("height").value = p.height;
    if (p.age) document.getElementById("age").value = p.age;
    if (p.gender) document.getElementById("gender").value = p.gender;
    if (p.activity) document.getElementById("activity").value = p.activity;
    if (p.goalMode) document.getElementById("goal-mode").value = p.goalMode;
  }

  // Lưu thêm trường phục vụ hydrate khi bấm calc-btn
  const origCalc = document.getElementById("calc-btn").onclick;
  document.getElementById("calc-btn").onclick = () => {
    if (origCalc) origCalc();
    if (state.profile) {
      state.profile.height = Number(document.getElementById("height").value) || state.profile.height;
      state.profile.age = Number(document.getElementById("age").value) || state.profile.age;
      state.profile.gender = document.getElementById("gender").value;
      state.profile.activity = Number(document.getElementById("activity").value);
      state.profile.goalMode = document.getElementById("goal-mode").value;
      saveState();
    }
  };

  // Lưu món mới vào customFoods khi thêm thủ công
  const origAddManual = document.getElementById("add-manual-btn").onclick;
  document.getElementById("add-manual-btn").onclick = () => {
    const name = document.getElementById("manual-name").value.trim();
    const cal = Number(document.getElementById("manual-cal").value) || 0;
    const pro = Number(document.getElementById("manual-pro").value) || 0;
    const carb = Number(document.getElementById("manual-carb").value) || 0;
    const fat = Number(document.getElementById("manual-fat").value) || 0;
    if (name && cal > 0) {
      customFoods[name.toLowerCase()] = { unit: "phần", base: 1, cal, pro, carb, fat, cat: "custom" };
      localStorage.setItem(CUSTOM_FOOD_KEY, JSON.stringify(customFoods));
      rebuildDatalist();
    }
    if (origAddManual) origAddManual();
  };

  // Nước & Tập luyện & Nạp ròng
  function renderExtras() {
    const d = datePicker.value;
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
    if (nEl) nEl.textContent = `Nạp ròng hôm nay: ${Math.max(0, Math.round(eaten - burned))} kcal (Đã ăn ${Math.round(eaten)} - Tập ${burned})`;
  }

  document.getElementById("water-add-btn")?.addEventListener("click", () => {
    const d = datePicker.value;
    state.water[d] = (Number(state.water[d]) || 0) + 250;
    saveState();
    renderExtras();
  });
  document.getElementById("water-reset-btn")?.addEventListener("click", () => {
    state.water[datePicker.value] = 0;
    saveState();
    renderExtras();
  });
  document.getElementById("save-workout-btn")?.addEventListener("click", () => {
    state.workouts[datePicker.value] = Math.max(0, Number(document.getElementById("workout-input").value) || 0);
    saveState();
    renderExtras();
  });

  // Lặp lại hôm qua
  document.getElementById("repeat-yesterday-btn")?.addEventListener("click", () => {
    const cur = new Date(datePicker.value + "T00:00:00");
    cur.setDate(cur.getDate() - 1);
    const prevIso = cur.toISOString().slice(0, 10);
    const prevItems = state.byDate[prevIso] || [];
    if (!prevItems.length) return alert("Hôm qua chưa có món nào để lặp lại.");
    state.byDate[datePicker.value] = [...getItems(), ...prevItems.map(x => ({ ...x }))];
    saveState();
    renderLog();
    renderExtras();
  });

  // Xuất / Nhập JSON
  document.getElementById("export-json-btn")?.addEventListener("click", () => {
    const payload = { user: currentUser, exportedAt: new Date().toISOString(), state, customFoods };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `calo-ai-${currentUser}-${datePicker.value}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  document.getElementById("import-json-input")?.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!data.state || typeof data.state !== "object") throw new Error("File JSON không hợp lệ");
      state = { profile: null, byDate: {}, workouts: {}, water: {}, ...data.state };
      if (data.customFoods && typeof data.customFoods === "object") {
        customFoods = { ...customFoods, ...data.customFoods };
        localStorage.setItem(CUSTOM_FOOD_KEY, JSON.stringify(customFoods));
      }
      saveState();
      rebuildDatalist();
      hydrateProfileForm();
      renderPlan();
      renderLog();
      renderExtras();
      alert("Đã nhập dữ liệu thành công.");
    } catch (err) {
      alert("Lỗi nhập JSON: " + err.message);
    }
    e.target.value = "";
  });

  // Đổi mật khẩu / PIN cục bộ
  document.getElementById("change-pw-btn")?.addEventListener("click", async () => {
    const nextPw = prompt("Nhập mật khẩu / PIN mới (tối thiểu 4 ký tự):");
    if (!nextPw || nextPw.length < 4) return alert("Mật khẩu phải từ 4 ký tự.");
    const users = JSON.parse(localStorage.getItem(USERS_KEY) || "{}");
    if (!users[currentUser]) return alert("Tài khoản khách không có mật khẩu để đổi.");
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(nextPw));
    users[currentUser].pwHash = Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
    alert("Đã cập nhật mật khẩu cục bộ.");
  });

  // Giới hạn dung lượng ảnh + Hủy gọi Gemini + báo lỗi rõ hơn
  const photoInput = document.getElementById("photo-input");
  const origPhotoChange = photoInput.onchange;
  photoInput.onchange = async (e) => {
    const file = e.target.files?.[0];
    if (file && file.size > MAX_IMAGE_BYTES) {
      alert("Ảnh vượt quá 8MB, hãy chọn ảnh nhỏ hơn.");
      e.target.value = "";
      return;
    }
    if (origPhotoChange) await origPhotoChange(e);
  };

  const cancelBtn = document.getElementById("cancel-ai-btn");
  cancelBtn?.addEventListener("click", () => {
    if (aiController) aiController.abort();
  });

  const analyzeBtn = document.getElementById("analyze-btn");
  const origAnalyze = analyzeBtn.onclick;
  analyzeBtn.onclick = async () => {
    const apiKey = apiKeyInput.value.trim();
    if (!apiKey) return alert("Bạn cần nhập Gemini API Key trước khi phân tích ảnh.");
    aiController = new AbortController();
    if (cancelBtn) cancelBtn.hidden = false;
    const origFetch = window.fetch;
    window.fetch = (url, opts = {}) => origFetch(url, { ...opts, signal: aiController.signal });
    try {
      await origAnalyze();
    } catch (err) {
      const box = document.getElementById("ai-result");
      if (box) {
        box.hidden = false;
        box.innerHTML = err.name === "AbortError"
          ? "Đã hủy phân tích ảnh."
          : `Lỗi AI: <strong>${err.message}</strong> (kiểm tra API key hoặc quota).`;
      }
    } finally {
      window.fetch = origFetch;
      aiController = null;
      if (cancelBtn) cancelBtn.hidden = true;
    }
  };

  document.getElementById("food-cat-filter")?.addEventListener("change", rebuildDatalist);
  datePicker.addEventListener("change", renderExtras);
  document.getElementById("add-manual-btn")?.addEventListener("click", () => setTimeout(renderExtras, 0));
  document.getElementById("clear-day-btn")?.addEventListener("click", () => setTimeout(renderExtras, 0));

  rebuildDatalist();
  hydrateProfileForm();
  renderExtras();
})();
