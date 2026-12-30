const USERS_KEY = "calo_ai_surplus_users_v1";
const SESSION_KEY = "calo_ai_surplus_session_v1";
const LEGACY_STORE_KEY = "calo_ai_surplus_v1";
const LEGACY_V2_KEY = "calo_ai_surplus_v2";
const LEGACY_KEY_STORAGE = "gemini_api_key_demo";

let mode = "login";

function loadUsers() {
  try { return JSON.parse(localStorage.getItem(USERS_KEY) || "{}"); } catch { return {}; }
}
function saveUsers(u) {
  localStorage.setItem(USERS_KEY, JSON.stringify(u));
}
async function hashPw(pw) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(pw));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
}

function migrateLegacyIfNeeded() {
  const guestStore = "calo_ai_surplus_v2_khach";
  if (!localStorage.getItem(guestStore)) {
    const raw = localStorage.getItem(LEGACY_V2_KEY) || localStorage.getItem(LEGACY_STORE_KEY);
    if (raw) localStorage.setItem(guestStore, raw);
  }
  const guestApi = "gemini_api_key_khach";
  if (!localStorage.getItem(guestApi) && localStorage.getItem(LEGACY_KEY_STORAGE)) {
    localStorage.setItem(guestApi, localStorage.getItem(LEGACY_KEY_STORAGE));
  }
}

document.querySelectorAll(".auth-tab").forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll(".auth-tab").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    mode = btn.dataset.mode;
    document.getElementById("submit-auth").textContent = mode === "login" ? "Đăng nhập" : "Tạo tài khoản";
    document.getElementById("auth-msg").textContent = "";
  };
});

document.getElementById("submit-auth").onclick = async () => {
  const username = document.getElementById("username").value.trim().toLowerCase();
  const password = document.getElementById("password").value;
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
  const pwHash = await hashPw(password);

  if (mode === "register") {
    if (users[username]) {
      msg.textContent = "Tên đăng nhập đã tồn tại.";
      return;
    }
    users[username] = { pwHash, createdAt: new Date().toISOString() };
    saveUsers(users);
    localStorage.setItem(SESSION_KEY, username);
    location.href = "app.html";
    return;
  }

  if (!users[username] || users[username].pwHash !== pwHash) {
    msg.textContent = "Sai tên đăng nhập hoặc mật khẩu.";
    return;
  }
  localStorage.setItem(SESSION_KEY, username);
  location.href = "app.html";
};

document.getElementById("guest-btn").onclick = () => {
  migrateLegacyIfNeeded();
  localStorage.setItem(SESSION_KEY, "khach");
  location.href = "app.html";
};

