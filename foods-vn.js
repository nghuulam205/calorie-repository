const EXTRA_FOOD_DB = {
  // Cơm & Xôi
  "cơm tấm sườn bì chả": { unit: "dĩa", base: 1, cal: 680, pro: 32, carb: 78, fat: 24, cat: "rice" },
  "cơm gà xối mỡ": { unit: "dĩa", base: 1, cal: 760, pro: 34, carb: 82, fat: 31, cat: "rice" },
  "cơm chiên dương châu": { unit: "dĩa", base: 1, cal: 620, pro: 20, carb: 76, fat: 24, cat: "rice" },
  "cơm gạo lứt": { unit: "g", base: 100, cal: 112, pro: 2.6, carb: 23.5, fat: 0.9, cat: "rice" },
  "xôi mặn": { unit: "gói", base: 1, cal: 520, pro: 18, carb: 68, fat: 18, cat: "rice" },
  "xôi gà": { unit: "gói", base: 1, cal: 550, pro: 24, carb: 66, fat: 20, cat: "rice" },
  "xôi xéo": { unit: "gói", base: 1, cal: 460, pro: 11, carb: 65, fat: 17, cat: "rice" },

  // Phở, Bún, Mì, Hủ tiếu, Cháo, Bánh mì
  "phở gà": { unit: "tô", base: 1, cal: 430, pro: 28, carb: 52, fat: 11, cat: "noodle" },
  "bún chả hà nội": { unit: "suất", base: 1, cal: 560, pro: 30, carb: 62, fat: 20, cat: "noodle" },
  "bún bò huế": { unit: "tô", base: 1, cal: 590, pro: 32, carb: 64, fat: 21, cat: "noodle" },
  "bún riêu cua": { unit: "tô", base: 1, cal: 480, pro: 24, carb: 56, fat: 16, cat: "noodle" },
  "bún đậu mắm tôm": { unit: "mẹt", base: 1, cal: 720, pro: 34, carb: 74, fat: 31, cat: "noodle" },
  "hủ tiếu nam vang": { unit: "tô", base: 1, cal: 490, pro: 25, carb: 60, fat: 15, cat: "noodle" },
  "mì tôm trứng": { unit: "tô", base: 1, cal: 440, pro: 14, carb: 56, fat: 17, cat: "noodle" },
  "cháo gà": { unit: "tô", base: 1, cal: 310, pro: 22, carb: 38, fat: 7, cat: "noodle" },
  "cháo thịt bằm": { unit: "tô", base: 1, cal: 330, pro: 18, carb: 40, fat: 10, cat: "noodle" },
  "bánh mì thịt nguội": { unit: "ổ", base: 1, cal: 420, pro: 17, carb: 50, fat: 16, cat: "noodle" },
  "bánh mì trứng": { unit: "ổ", base: 1, cal: 380, pro: 14, carb: 48, fat: 14, cat: "noodle" },
  "bánh mì chảo": { unit: "phần", base: 1, cal: 640, pro: 31, carb: 54, fat: 32, cat: "noodle" },
  "bánh cuốn": { unit: "dĩa", base: 1, cal: 340, pro: 12, carb: 48, fat: 10, cat: "noodle" },

  // Thịt, Cá, Hải sản, Đậu
  "gỏi cuốn tôm thịt": { unit: "cuốn", base: 1, cal: 85, pro: 6, carb: 11, fat: 1.8, cat: "meat" },
  "nem rán / chả giò": { unit: "cuốn", base: 1, cal: 110, pro: 5, carb: 9, fat: 6, cat: "meat" },
  "thịt kho tàu": { unit: "g", base: 100, cal: 290, pro: 19, carb: 8, fat: 20, cat: "meat" },
  "sườn nướng": { unit: "g", base: 100, cal: 270, pro: 22, carb: 6, fat: 17, cat: "meat" },
  "cá kho tộ": { unit: "g", base: 100, cal: 195, pro: 21, carb: 6, fat: 9.5, cat: "meat" },
  "cá hồi áp chảo": { unit: "g", base: 100, cal: 208, pro: 20, carb: 0, fat: 13.4, cat: "meat" },
  "tôm luộc": { unit: "g", base: 100, cal: 99, pro: 24, carb: 0.2, fat: 0.3, cat: "meat" },
  "đậu phụ trắng": { unit: "miếng", base: 1, cal: 85, pro: 8.5, carb: 2, fat: 4.8, cat: "meat" },
  "đậu phụ sốt cà chua": { unit: "phần", base: 1, cal: 240, pro: 15, carb: 14, fat: 13, cat: "meat" },
  "trứng vịt lộn": { unit: "quả", base: 1, cal: 182, pro: 13.6, carb: 4, fat: 12.4, cat: "meat" },

  // Rau, Canh, Sữa, Trái cây
  "rau muống xào tỏi": { unit: "dĩa", base: 1, cal: 155, pro: 5, carb: 8, fat: 11, cat: "veg" },
  "cải thìa luộc": { unit: "g", base: 100, cal: 25, pro: 2, carb: 4, fat: 0.3, cat: "veg" },
  "canh bí đỏ thịt bằm": { unit: "tô", base: 1, cal: 165, pro: 10, carb: 16, fat: 6.5, cat: "veg" },
  "canh chua cá": { unit: "tô", base: 1, cal: 190, pro: 18, carb: 13, fat: 6.5, cat: "veg" },
  "sữa chua không đường": { unit: "hộp", base: 1, cal: 65, pro: 4, carb: 6, fat: 3, cat: "veg" },
  "sữa đặc": { unit: "muỗng", base: 1, cal: 60, pro: 1.5, carb: 10, fat: 1.6, cat: "veg" },
  "táo": { unit: "quả", base: 1, cal: 95, pro: 0.5, carb: 25, fat: 0.3, cat: "veg" },
  "cam": { unit: "quả", base: 1, cal: 62, pro: 1.2, carb: 15, fat: 0.2, cat: "veg" },
  "bơ": { unit: "g", base: 100, cal: 160, pro: 2, carb: 8.5, fat: 14.7, cat: "veg" },
  "khoai lang luộc": { unit: "g", base: 100, cal: 86, pro: 1.6, carb: 20, fat: 0.1, cat: "veg" },
  "whey protein": { unit: "muỗng", base: 1, cal: 120, pro: 24, carb: 3, fat: 1.5, cat: "veg" }
};

function detectFoodCategory(name, entry) {
  if (entry?.cat) return entry.cat;
  const s = (name || "").toLowerCase();
  if (/cơm|xôi/.test(s)) return "rice";
  if (/phở|bún|mì|hủ tiếu|cháo|bánh mì|bánh cuốn/.test(s)) return "noodle";
  if (/gà|bò|heo|thịt|cá|tôm|trứng|đậu|sườn|nem|chả/.test(s)) return "meat";
  if (/rau|cải|canh|táo|cam|chuối|bơ|sữa|khoai|whey/.test(s)) return "veg";
  return "all";
}
