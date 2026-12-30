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

  window.showToast = (msg) => {
    const wrap = document.getElementById("toast-wrap");
    if (!wrap) return;
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => el.remove(), 2200);
  };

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
    const isCut = Number(st.profile?.delta || 0) < 0;

    let sumCal = 0;
    let sumPro = 0;
    let hitDays = 0;

    for (let i = 6; i >= 0; i--) {
      const d = new Date(base);
      d.setDate(base.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      const items = Array.isArray(st.byDate?.[iso]) ? st.byDate[iso] : [];
      const dayCal = items.reduce((s, x) => s + (Number(x.cal) || 0), 0);
      const dayPro = items.reduce((s, x) => s + (Number(x.protein) || 0), 0);
      sumCal += dayCal;
      sumPro += dayPro;
      if (target > 0 && dayCal > 0 && (isCut ? dayCal <= target : dayCal >= target)) {
        hitDays++;
      }
    }

    summaryBox.innerHTML = `
      <div class="kpi"><span>TB Calo / ngày</span><strong>${Math.round(sumCal / 7)}</strong></div>
      <div class="kpi"><span>TB Protein / ngày</span><strong>${Math.round(sumPro / 7)}g</strong></div>
      <div class="kpi"><span>Ngày đạt mục tiêu</span><strong>${hitDays}/7</strong></div>
    `;
  };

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

  const nameInput = document.getElementById("manual-name");
  const resultsEl = document.getElementById("food-search-results");

  const getCustomFoods = () => {
    const keys = [`calo_custom_foods_${currentUser}`, "calo_custom_foods"];
    for (const k of keys) {
      const data = safeParse(localStorage.getItem(k), null);
      if (data && typeof data === "object") return data;
    }
    return {};
  };

  const getMergedFoods = () => {
    const baseDB =
      (typeof window.FOOD_DB === "object" && window.FOOD_DB) ||
      (typeof window.foodsVN === "object" && window.foodsVN) ||
      {};
    return { ...baseDB, ...getCustomFoods() };
  };

  function renderSearchResults() {
    if (!nameInput || !resultsEl) return;
    const q = nameInput.value.trim().toLowerCase();
    const cat = document.getElementById("food-cat-filter")?.value || "all";
    const customFoods = getCustomFoods();
    const merged = getMergedFoods();

    let entries =
      searchScope === "recent"
        ? recentFoods.map((k) => [k, merged[k]]).filter(([, v]) => Boolean(v))
        : searchScope === "custom"
          ? Object.entries(customFoods)
          : Object.entries(merged);

    entries = entries
      .filter(([name, entry]) => {
        const key = String(name).toLowerCase();
        const isCustom = Boolean(customFoods[name]);
        const entryCat = entry?.cat || entry?.category || "all";
        const catOk =
          cat === "all" || (cat === "custom" ? isCustom : entryCat === cat);
        const qOk = !q || key.includes(q);
        return catOk && qOk;
      })
      .slice(0, 12);

    if (!entries.length && !q) {
      resultsEl.hidden = true;
      return;
    }

    resultsEl.hidden = false;
    resultsEl.innerHTML = entries.length
      ? entries
          .map(([name, info]) => {
            const base = info?.base ?? 100;
            const unit = info?.unit ?? "g";
            const cal = Math.round(Number(info?.cal) || 0);
            return `
              <button type="button" class="search-item" data-name="${name}">
                <span><strong>${name}</strong> <small>(${base} ${unit})</small></span>
                <strong>${cal} kcal</strong>
              </button>
            `;
          })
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

  nameInput?.addEventListener("focus", renderSearchResults);
  nameInput?.addEventListener("input", renderSearchResults);

  resultsEl?.addEventListener("click", (e) => {
    const item = e.target.closest(".search-item");
    if (!item) return;
    nameInput.value = item.dataset.name;
    resultsEl.hidden = true;
    document.getElementById("auto-calc-btn")?.click();
    showToast(`Đã chọn ${item.dataset.name}`);
  });

  document.addEventListener("click", (e) => {
    if (
      !e.target.closest("#manual-name, #food-search-results, #search-tabs") &&
      resultsEl
    ) {
      resultsEl.hidden = true;
    }
  });

  document.getElementById("add-manual-btn")?.addEventListener("click", () => {
    const name = (nameInput?.value || "").trim().toLowerCase();
    if (!name) return;
    recentFoods = [name, ...recentFoods.filter((x) => x !== name)].slice(0, 15);
    localStorage.setItem(RECENT_KEY, JSON.stringify(recentFoods));
    showToast("Đã thêm món vào nhật ký");
    setTimeout(renderProgressSummary, 100);
  });

  switchTab("today");
})();
