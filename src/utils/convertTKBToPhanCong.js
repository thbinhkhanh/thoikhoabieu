
import { normalizeTeacherName } from "./importTKB_GVBM";

// ======================================================
// KIỂM TRA TÊN LỚP HỢP LỆ
// ======================================================
const isValidClass = (value) => {
  const lop = String(value || "").trim();

  if (!lop) return false;

  return /^\d+\s*\.\s*\d+$/.test(lop);
};

export const convertTKBToPhanCong = (result) => {
  if (!result?.tkb || typeof result.tkb !== "object") {
    throw new Error("Không có dữ liệu thời khóa biểu để chuyển đổi.");
  }

  const converted = {};

  // Duyệt toàn bộ giáo viên trong file Excel
  Object.entries(result.tkb).forEach(([teacherKey, schedule]) => {
    const teacherName =
      result.teachers?.find(
        (name) =>
          normalizeTeacherName(name) ===
          normalizeTeacherName(teacherKey)
      ) || teacherKey;

    const phanCong = {};
    const classPeriods = {};

    // Duyệt tất cả các ngày trong tuần
    for (let day = 2; day <= 6; day++) {
      const daySchedule = schedule?.[`Thứ ${day}`];

      if (!daySchedule) continue;

      // Duyệt buổi sáng và buổi chiều
      ["morning", "afternoon"].forEach((session) => {
        const periods = daySchedule[session] || [];

        periods.forEach((slot) => {
          if (!slot) return;

          const lop = String(slot.class || "").trim();
          const mon = String(
            slot.subject || result.subject || ""
          ).trim();

          // Bỏ qua ô không phải tên lớp
          if (!isValidClass(lop)) return;

          if (!mon) return;

          const normalizedClass = lop.replace(/\s+/g, "");
          
          // Tạo danh sách lớp theo môn
          if (!phanCong[mon]) {
            phanCong[mon] = [];
          }

          // Không thêm trùng lớp
          if (!phanCong[mon].includes(normalizedClass)) {
            phanCong[mon].push(normalizedClass);
          }

          // Đếm số tiết của lớp theo môn
          const key = `${normalizedClass}|${mon}`;

          classPeriods[key] =
            (classPeriods[key] || 0) + 1;
        });
      });
    }

    // Danh sách môn giáo viên thực sự có lớp được phân công
    const monDay = Object.keys(phanCong);

    // Tạo tên viết tắt môn
    const vietTatMon = {};

    monDay.forEach((mon) => {
      vietTatMon[mon] = mon
        .split(/\s+/)
        .filter(Boolean)
        .map((tu) => tu[0])
        .join("")
        .toUpperCase();
    });

    // Tính tổng số tiết
    const totalPeriods = Object.values(classPeriods).reduce(
      (sum, value) => sum + Number(value || 0),
      0
    );

    converted[teacherKey] = {
      gvbmId: "",
      hoTen: teacherName,
      monDay,
      vietTatMon,
      phanCong,
      classPeriods,
      totalPeriods,
    };
  });

  return converted;
};

// ======================================================
// TÌM DỮ LIỆU PHÂN CÔNG THEO TÊN GIÁO VIÊN
// ======================================================
export const findPhanCongByTeacher = (
  converted,
  teacherName
) => {
  const targetKey = normalizeTeacherName(teacherName);

  return (
    Object.values(converted || {}).find(
      (item) =>
        normalizeTeacherName(item.hoTen) === targetKey
    ) || null
  );
};
