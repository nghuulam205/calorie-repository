const EXTRA_FOOD_DB = {
  // Cơm & Xôi
  "cơm tấm sườn bì chả": { unit: "dĩa", base: 1, cal: 680, pro: 32, carb: 78, fat: 24 },
  "cơm gà xối mỡ": { unit: "dĩa", base: 1, cal: 760, pro: 34, carb: 82, fat: 31 },
  "cơm chiên dương châu": { unit: "dĩa", base: 1, cal: 620, pro: 20, carb: 76, fat: 24 },
  "cơm gạo lứt": { unit: "g", base: 100, cal: 112, pro: 2.6, carb: 23.5, fat: 0.9 },
  "xôi mặn": { unit: "gói", base: 1, cal: 520, pro: 18, carb: 68, fat: 18 },
  "xôi gà": { unit: "gói", base: 1, cal: 550, pro: 24, carb: 66, fat: 20 },
  "xôi xéo": { unit: "gói", base: 1, cal: 460, pro: 11, carb: 65, fat: 17 },

  // Phở, Bún, Mì, Hủ tiếu, Cháo
  "phở gà": { unit: "tô", base: 1, cal: 430, pro: 28, carb: 52, fat: 11 },
  "bún chả hà nội": { unit: "suất", base: 1, cal: 560, pro: 30, carb: 62, fat: 20 },
  "bún bò huế": { unit: "tô", base: 1, cal: 590, pro: 32, carb: 64, fat: 21 },
  "bún riêu cua": { unit: "tô", base: 1, cal: 480, pro: 24, carb: 56, fat: 16 },
  "bún đậu mắm tôm": { unit: "mẹt", base: 1, cal: 720, pro: 34, carb: 74, fat: 31 },
  "hủ tiếu nam vang": { unit: "tô", base: 1, cal: 490, pro: 25, carb: 60, fat: 15 },
  "mì tôm trứng": { unit: "tô", base: 1, cal: 440, pro: 14, carb: 56, fat: 17 },
  "cháo gà": { unit: "tô", base: 1, cal: 310, pro: 22, carb: 38, fat: 7 },
  "cháo thịt bằm": { unit: "tô", base: 1, cal: 330, pro: 18, carb: 40, fat: 10 },

  // Bánh mì & Ăn vặt
  "bánh mì thịt nguội": { unit: "ổ", base: 1, cal: 420, pro: 17, carb: 50, fat: 16 },
  "bánh mì trứng": { unit: "ổ", base: 1, cal: 380, pro: 14, carb: 48, fat: 14 },
  "bánh mì chảo": { unit: "phần", base: 1, cal: 640, pro: 31, carb: 54, fat: 32 },
  "bánh cuốn": { unit: "dĩa", base: 1, cal: 340, pro: 12, carb: 48, fat: 10 },
  "gỏi cuốn tôm thịt": { unit: "cuốn", base: 1, cal: 85, pro: 6, carb: 11, fat: 1.8 },
  "nem rán / chả giò": { unit: "cuốn", base: 1, cal: 110, pro: 5, carb: 9, fat: 6 },

  // Thịt, Cá, Hải sản, Đậu
  "thịt kho tàu": { unit: "g", base: 100, cal: 290, pro: 19, carb: 8, fat: 20 },
  "sườn nướng": { unit: "g", base: 100, cal: 270, pro: 22, carb: 6, fat: 17 },
  "cá kho tộ": { unit: "g", base: 100, cal: 195, pro: 21, carb: 6, fat: 9.5 },
  "cá hồi áp chảo": { unit: "g", base: 100, cal: 208, pro: 20, carb: 0, fat: 13.4 },
  "tôm luộc": { unit: "g", base: 100, cal: 99, pro: 24, carb: 0.2, fat: 0.3 },
  "đậu phụ trắng": { unit: "miếng", base: 1, cal: 85, pro: 8.5, carb: 2, fat: 4.8 },
  "đậu phụ sốt cà chua": { unit: "phần", base: 1, cal: 240, pro: 15, carb: 14, fat: 13 },
  "trứng vịt lộn": { unit: "quả", base: 1, cal: 182, pro: 13.6, carb: 4, fat: 12.4 },

  // Rau & Canh
  "rau muống xào tỏi": { unit: "dĩa", base: 1, cal: 155, pro: 5, carb: 8, fat: 11 },
  "cải thìa luộc": { unit: "g", base: 100, cal: 25, pro: 2, carb: 4, fat: 0.3 },
  "canh bí đỏ thịt bằm": { unit: "tô", base: 1, cal: 165, pro: 10, carb: 16, fat: 6.5 },
  "canh chua cá": { unit: "tô", base: 1, cal: 190, pro: 18, carb: 13, fat: 6.5 },

  // Sữa, Trái cây, Đồ uống
  "sữa chua không đường": { unit: "hộp", base: 1, cal: 65, pro: 4, carb: 6, fat: 3 },
  "sữa đặc": { unit: "muỗng", base: 1, cal: 60, pro: 1.5, carb: 10, fat: 1.6 },
  "táo": { unit: "quả", base: 1, cal: 95, pro: 0.5, carb: 25, fat: 0.3 },
  "cam": { unit: "quả", base: 1, cal: 62, pro: 1.2, carb: 15, fat: 0.2 },
  "bơ": { unit: "g", base: 100, cal: 160, pro: 2, carb: 8.5, fat: 14.7 },
  "khoai lang luộc": { unit: "g", base: 100, cal: 86, pro: 1.6, carb: 20, fat: 0.1 },
  "whey protein": { unit: "muỗng", base: 1, cal: 120, pro: 24, carb: 3, fat: 1.5 }
};
