(() => {
  const currentUser =
    document.getElementById("current-user")?.textContent?.trim() || "khach";
  const RECENT_KEY = `calo_recent_foods_${currentUser}`;

  const safeParse = (raw, fallback) => {
    try {
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  };

  let recentFoods = safeParse(localStorage.getItem(RECENT_KEY), []) || [];
  let searchScope = "all";

  const stripDiacritics = (str) =>
    String(str || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .toLowerCase()
      .trim();

  const round1 = (n) => Math.round((Number(n) || 0) * 10) / 10;

  // --- Toast ---
  window.showToast = (msg) => {
    const wrap = document.getElementById("toast-wrap");
    if (!wrap) return;
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => el.remove(), 2200);
  };

  // --- Tách card Tài khoản & Sao lưu ---
  const profileSection = document.querySelector('section.card[data-tab="profile"]');
  const changePwBtn = document.getElementById("change-pw-btn");
  const exportBtn = document.getElementById("export-json-btn");
  const importInput = document.getElementById("import-json-input");

  if (
    profileSection &&
    changePwBtn &&
    exportBtn &&
    importInput &&
    !document.querySelector(".account-card")
  ) {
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

  // --- Tóm tắt 7 ngày ---
  const weekChart = document.getElementById("week-chart");
  let summaryBox = document.getElementById("progress-summary");
  if (weekChart && !summaryBox) {
    summaryBox = document.createElement("div");
    summaryBox.id = "progress-summary";
    summaryBox.className = "progress-summary";
    weekChart.insertAdjacentElement("beforebegin", summaryBox);
  }

  const getSelectedDate = () =>
    document.getElementById("date-picker")?.value ||
    new Date().toISOString().slice(0, 10);

  const readStateFromStorage = () => {
    const keys = [
      `calo_state_${currentUser}`,
      `calorie_state_${currentUser}`,
      "calo_state",
      "calorie_state"
    ];
    for (const k of keys) {
      const data = safeParse(localStorage.getItem(k), null);
      if (data && typeof data === "object" && data.byDate) return data;
    }
    return { profile: null, byDate: {} };
  };

  const renderProgressSummary = () => {
    if (!summaryBox) return;
    const st = readStateFromStorage();
    const base = new Date(getSelectedDate() + "T00:00:00");
    const target = Number(st.profile?.target || 0);
    const delta = Number(st.profile?.delta || 0);
    const isCut = delta < 0;

    let sumCal = 0;
    let sumPro = 0;
    let hitDays = 0;

    for (let i = 6; i >= 0; i--) {
      const d = new Date(base);
      d.setDate(base.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      const items = Array.isArray(st.byDate?.[iso]) ? st.byDate[iso] : [];
      const dayCal = items.reduce((s, x) => s + (Number(x.cal) || 0), 0);
      const dayPro = items.reduce((s, x) => s + (Number(x.protein ?? x.pro) || 0), 0);
      sumCal += dayCal;
      sumPro += dayPro;
      if (target > 0 && dayCal > 0) {
        const ok = isCut
          ? dayCal <= target * 1.05
          : Math.abs(dayCal - target) <= target * 0.12;
        if (ok) hitDays++;
      }
    }

    summaryBox.innerHTML = `
      <div class="kpi"><span>TB Calo / ngày</span><strong>${Math.round(sumCal / 7)}</strong></div>
      <div class="kpi"><span>TB Protein / ngày</span><strong>${round1(sumPro / 7)}g</strong></div>
      <div class="kpi"><span>Ngày sát mục tiêu</span><strong>${hitDays}/7</strong></div>
    `;
  };

  // --- Chuyển tab ---
  const nav = document.getElementById("bottom-nav");
  function switchTab(tab) {
    document.querySelectorAll("section.card[data-tab]").forEach((sec) => {
      sec.hidden = sec.dataset.tab !== tab;
    });
    nav?.querySelectorAll(".nav-btn").forEach((btn) => {
      const active = btn.dataset.target === tab;
      btn.classList.toggle("active", active);
      if (active) btn.setAttribute("aria-current", "page");
      else btn.removeAttribute("aria-current");
    });
    if (tab === "progress") renderProgressSummary();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  nav?.addEventListener("click", (e) => {
    const btn = e.target.closest(".nav-btn");
    if (btn?.dataset.target) switchTab(btn.dataset.target);
  });

  // --- Cơ sở dữ liệu món ăn & tính toán chính xác ---
  const getCustomFoods = () => {
    const keys = [`calo_custom_foods_${currentUser}`, "calo_custom_foods"];
    for (const k of keys) {
      const data = safeParse(localStorage.getItem(k), null);
      if (data && typeof data === "object") return data;
    }
    return {};
  };

  const getBaseDB = () => {
    const candidates = [
      window.FOOD_DB,
      window.foodsVN,
      window.FOODS_VN,
      window.foods
    ];
    for (const obj of candidates) {
      if (obj && typeof obj === "object" && !Array.isArray(obj)) return obj;
    }
    return {};
  };

  const normalizeEntry = (raw) => {
    if (!raw || typeof raw !== "object") return null;
    const base = Number(raw.base ?? raw.serving ?? 100) || 100;
    const unit = String(raw.unit || "g").trim();
    const protein = Number(raw.protein ?? raw.pro ?? raw.p ?? 0) || 0;
    const carb = Number(raw.carb ?? raw.carbs ?? raw.c ?? 0) || 0;
    const fat = Number(raw.fat ?? raw.f ?? 0) || 0;
    const rawCal = Number(raw.cal ?? raw.kcal ?? raw.calories ?? 0);
    const cal = rawCal > 0 ? rawCal : protein * 4 + carb * 4 + fat * 9;
    const cat = String(raw.cat || raw.category || "all");
    return { base, unit, cal, protein, carb, fat, cat };
  };

  const getMergedFoods = () => {
    const merged = {};
    const baseDB = getBaseDB();
    const customDB = getCustomFoods();

    for (const [k, v] of Object.entries(baseDB)) {
      const norm = normalizeEntry(v);
      if (norm) merged[k] = { ...norm, isCustom: false };
    }
    for (const [k, v] of Object.entries(customDB)) {
      const norm = normalizeEntry(v);
      if (norm) merged[k] = { ...norm, isCustom: true };
    }
    return merged;
  };

  const findFoodEntry = (queryName, merged) => {
    const qNorm = stripDiacritics(queryName);
    if (!qNorm) return null;
    if (merged[queryName]) return { name: queryName, info: merged[queryName] };
    for (const [name, info] of Object.entries(merged)) {
      if (stripDiacritics(name) === qNorm) return { name, info };
    }
    for (const [name, info] of Object.entries(merged)) {
      if (stripDiacritics(name).includes(qNorm)) return { name, info };
    }
    return null;
  };

  const computeScaledMacros = (info, amount) => {
    const qty = Number(amount);
    const validQty = Number.isFinite(qty) && qty > 0 ? qty : info.base;
    const ratio = validQty / (info.base || 100);

    const protein = round1(info.protein * ratio);
    const carb = round1(info.carb * ratio);
    const fat = round1(info.fat * ratio);
    const fromMacro = protein * 4 + carb * 4 + fat * 9;
    const scaledCal = info.cal * ratio;
    // Nếu macro có đủ và chênh lệch với cal gốc > 18% thì ưu tiên kiểm tra lại
    const cal =
      scaledCal > 0
        ? Math.round(scaledCal)
        : Math.round(fromMacro);

    return { qty: validQty, ratio, cal, protein, carb, fat };
  };

  // --- Elements nhập tay ---
  const nameInput = document.getElementById("manual-name");
  const gramsInput = document.getElementById("manual-grams");
  const calInput = document.getElementById("manual-cal");
  const proInput = document.getElementById("manual-pro");
  const carbInput = document.getElementById("manual-carb");
  const fatInput = document.getElementById("manual-fat");
  const hintEl = document.getElementById("manual-hint");
  const resultsEl = document.getElementById("food-search-results");
  const catSelect = document.getElementById("food-cat-filter");
  const autoCalcBtn = document.getElementById("auto-calc-btn");

  let manualCalEdited = false;

  const syncManualFromDB = (forceQty = false) => {
    if (!nameInput) return false;
    const merged = getMergedFoods();
    const match = findFoodEntry(nameInput.value, merged);
    if (!match) return false;

    const { name, info } = match;
    let qty = Number(gramsInput?.value);
    if (forceQty || !Number.isFinite(qty) || qty <= 0) {
      qty = info.base;
      if (gramsInput) gramsInput.value = String(qty);
    }

    const scaled = computeScaledMacros(info, qty);
    if (calInput) calInput.value = String(scaled.cal);
    if (proInput) proInput.value = String(scaled.protein);
    if (carbInput) carbInput.value = String(scaled.carb);
    if (fatInput) fatInput.value = String(scaled.fat);
    manualCalEdited = false;

    if (hintEl) {
      const kcal449 = Math.round(
        scaled.protein * 4 + scaled.carb * 4 + scaled.fat * 9
      );
      const diff = scaled.cal - kcal449;
      const diffNote =
        Math.abs(diff) >= 15
          ? ` (lệch ${diff > 0 ? "+" : ""}${diff} kcal so với 4-4-9 do gia vị/nước dùng)`
          : "";
      hintEl.textContent = `${name}: ${scaled.qty} ${info.unit} → ${scaled.cal} kcal | P ${scaled.protein}g · C ${scaled.carb}g · F ${scaled.fat}g${diffNote}`;
    }
    return true;
  };

  // Khi sửa P/C/F thủ công -> tự tính lại Kcal theo 4-4-9 nếu người dùng chưa tự gõ Kcal
  const syncCalFromMacros = () => {
    const p = Number(proInput?.value) || 0;
    const c = Number(carbInput?.value) || 0;
    const f = Number(fatInput?.value) || 0;
    if (p === 0 && c === 0 && f === 0) return;
    const est = Math.round(p * 4 + c * 4 + f * 9);
    if (calInput && (!manualCalEdited || !calInput.value.trim())) {
      calInput.value = String(est);
    }
    if (hintEl) {
      hintEl.textContent = `Ước tính theo 4-4-9: ${est} kcal (P ${round1(p)}g · C ${round1(c)}g · F ${round1(f)}g).`;
    }
  };

  proInput?.addEventListener("input", syncCalFromMacros);
  carbInput?.addEventListener("input", syncCalFromMacros);
  fatInput?.addEventListener("input", syncCalFromMacros);
  calInput?.addEventListener("input", () => {
    manualCalEdited = Boolean(calInput.value.trim());
  });

  gramsInput?.addEventListener("input", () => {
    if (!syncManualFromDB(false)) {
      syncCalFromMacros();
    }
  });

  // Chặn auto-calc cũ làm ghi đè sai nếu cần, hoặc chạy đồng bộ sau nó
  autoCalcBtn?.addEventListener("click", () => {
    setTimeout(() => {
      if (!syncManualFromDB(false)) {
        syncCalFromMacros();
        showToast("Chưa có trong DB — hãy bấm AI ước lượng hoặc nhập P/C/F");
      }
    }, 0);
  });

  function renderSearchResults() {
    if (!nameInput || !resultsEl) return;
    const qNorm = stripDiacritics(nameInput.value);
    const cat = catSelect?.value || "all";
    const merged = getMergedFoods();

    let entries =
      searchScope === "recent"
        ? recentFoods
            .map((k) => {
              const found = findFoodEntry(k, merged);
              return found ? [found.name, found.info] : null;
            })
            .filter(Boolean)
        : searchScope === "custom"
          ? Object.entries(merged).filter(([, info]) => info.isCustom)
          : Object.entries(merged);

    entries = entries
      .filter(([name, info]) => {
        const catOk =
          cat === "all" ||
          (cat === "custom" ? info.isCustom : info.cat === cat);
        const qOk = !qNorm || stripDiacritics(name).includes(qNorm);
        return catOk && qOk;
      })
      .slice(0, 15);

    if (!entries.length && !qNorm) {
      resultsEl.hidden = true;
      return;
    }

    resultsEl.hidden = false;
    resultsEl.innerHTML = entries.length
      ? entries
          .map(
            ([name, info]) => `
              <button type="button" class="search-item" data-name="${name.replace(/"/g, "&quot;")}">
                <span>
                  <strong>${name}</strong>
                  <small>(${info.base} ${info.unit} · P${round1(info.protein)} C${round1(info.carb)} F${round1(info.fat)})</small>
                </span>
                <strong>${Math.round(info.cal)} kcal</strong>
              </button>
            `
          )
          .join("")
      : `<div class="note">Không có món khớp — bấm "AI ước lượng" để tính nhanh.</div>`;
  }

  document.getElementById("search-tabs")?.addEventListener("click", (e) => {
    const btn = e.target.closest(".chip-btn");
    if (!btn) return;
    searchScope = btn.dataset.scope;
    document
      .querySelectorAll("#search-tabs .chip-btn")
      .forEach((b) => b.classList.toggle("active", b === btn));
    renderSearchResults();
  });

  catSelect?.addEventListener("change", renderSearchResults);
  nameInput?.addEventListener("focus", renderSearchResults);
  nameInput?.addEventListener("input", renderSearchResults);

  resultsEl?.addEventListener("click", (e) => {
    const item = e.target.closest(".search-item");
    if (!item) return;
    const chosen = item.dataset.name || "";
    nameInput.value = chosen;
    resultsEl.hidden = true;
    syncManualFromDB(true);
    showToast(`Đã chọn ${chosen}`);
  });

  document.addEventListener("click", (e) => {
    if (
      !e.target.closest("#manual-name, #food-search-results, #search-tabs, #food-cat-filter") &&
      resultsEl
    ) {
      resultsEl.hidden = true;
    }
  });

  document.getElementById("add-manual-btn")?.addEventListener("click", () => {
    const name = (nameInput?.value || "").trim();
    if (!name) return;
    // Nếu người dùng chưa bấm tính mà món có trong DB thì tự điền trước khi lưu
    if (calInput && !calInput.value.trim()) {
      syncManualFromDB(false);
    }
    const key = name.toLowerCase();
    recentFoods = [key, ...recentFoods.filter((x) => x !== key)].slice(0, 15);
    localStorage.setItem(RECENT_KEY, JSON.stringify(recentFoods));
    showToast("Đã thêm món vào nhật ký");
    setTimeout(renderProgressSummary, 150);
  });

  window.addEventListener("storage", (e) => {
    if (e.key && e.key.includes("state")) renderProgressSummary();
  });

  switchTab("today");
})();
