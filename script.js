const state = JSON.parse(localStorage.getItem("calo_app") || '{"goal":0,"items":[]}');

function save() {
  localStorage.setItem("calo_app", JSON.stringify(state));
  render();
}

function render() {
  document.getElementById("goal").textContent = state.goal;
  const list = document.getElementById("list");
  list.innerHTML = "";
  let total = 0;

  state.items.forEach((item, idx) => {
    total += item.cal;
    const li = document.createElement("li");
    li.innerHTML = `<span>${item.name} (${item.cal} kcal)</span><button type="button" data-i="${idx}">Xóa</button>`;
    list.appendChild(li);
  });

  document.getElementById("total").textContent = total;
}

document.getElementById("calc-btn").onclick = () => {
  const w = Number(document.getElementById("weight").value);
  const h = Number(document.getElementById("height").value);
  const a = Number(document.getElementById("age").value);
  const g = document.getElementById("gender").value;
  if (!w || !h || !a) return;
  const bmr = 10 * w + 6.25 * h - 5 * a + (g === "male" ? 5 : -161);
  state.goal = Math.round(bmr * 1.375);
  save();
};

document.getElementById("add-btn").onclick = () => {
  const name = document.getElementById("food").value.trim();
  const cal = Number(document.getElementById("cal").value);
  if (!name || !cal) return;
  state.items.push({ name, cal });
  document.getElementById("food").value = "";
  document.getElementById("cal").value = "";
  save();
};

document.getElementById("list").onclick = (e) => {
  if (e.target.tagName !== "BUTTON") return;
  state.items.splice(Number(e.target.dataset.i), 1);
  save();
};

render();
