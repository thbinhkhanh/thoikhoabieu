// =========================================================
// IMPORT EXCEL - TKB GVCN TOÀN TRƯỜNG
// Quét động, không phụ thuộc số dòng cố định
// =========================================================

import ExcelJS from "exceljs";
import { doc, setDoc } from "firebase/firestore";
import { normalizeSubjectName } from "./importTKB_GVBM";

const DEFAULT_WEEKDAYS = [
  "Thứ 2",
  "Thứ 3",
  "Thứ 4",
  "Thứ 5",
  "Thứ 6",
];

// =========================================================
// ĐỌC NỘI DUNG Ô EXCEL
// =========================================================

const getCellText = (value) => {
  if (value === null || value === undefined) return "";

  if (typeof value === "object") {
    if (value.richText) {
      return value.richText.map((t) => t.text || "").join("");
    }

    if (value.text !== undefined) {
      return String(value.text);
    }

    if (value.result !== undefined) {
      return String(value.result);
    }
  }

  return String(value);
};

// =========================================================
// CHUẨN HÓA CHỮ ĐỂ SO SÁNH
// =========================================================

const normalizeText = (value) =>
  getCellText(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .trim()
    .replace(/\s+/g, " ")
    .toUpperCase();

// =========================================================
// LẤY NỘI DUNG CÁC CỘT A -> H
// =========================================================

const getRowTexts = (row) => {
  const result = [];

  for (let c = 1; c <= 8; c++) {
    result.push(getCellText(row.getCell(c).value).trim());
  }

  return result;
};

// =========================================================
// NHẬN DIỆN DÒNG GVCN
// =========================================================

const isTeacherRow = (row) => {
  if (!row) return false;

  return getRowTexts(row).some((text) =>
    normalizeText(text).includes("GVCN:")
  );
};

// =========================================================
// LẤY TÊN LỚP TỪ DÒNG GVCN
// =========================================================

const getClassName = (row) => {
  const rowText = normalizeText(getRowTexts(row).join(" "));

  const match = rowText.match(/LOP\s*:\s*([A-Z0-9._-]+)/);

  return match ? match[1] : "";
};

// =========================================================
// NHẬN DIỆN DÒNG TIÊU ĐỀ BẢNG
// =========================================================

const isHeaderRow = (row, weekdays) => {
  if (!row) return false;

  // Cột D -> H là Thứ 2 -> Thứ 6
  return weekdays.every((day, idx) => {
    const actual = normalizeText(
      row.getCell(4 + idx).value
    );

    const expected = normalizeText(day);

    return actual === expected;
  });
};

// =========================================================
// NHẬN DIỆN DÒNG RA CHƠI / TRUY BÀI
// =========================================================

const isSkipRow = (row) => {
  const texts = getRowTexts(row)
    .map(normalizeText)
    .join(" ");

  return (
    texts.includes("RA CHOI") ||
    texts.includes("TRUY BAI")
  );
};

// =========================================================
// LẤY SỐ TIẾT TỪ CỘT A HOẶC B
// =========================================================

const getPeriodNumber = (row, isAfternoon) => {
  const colA = normalizeText(row.getCell(1).value);
  const colB = normalizeText(row.getCell(2).value);

  // Thông thường tiết nằm ở cột A
  let match = colA.match(/^TIET\s*(\d+)/);

  if (match) {
    return Number(match[1]);
  }

  // Tiết đầu tiên buổi chiều có thể nằm ở cột B
  // do cột A đang ghi CHIỀU
  if (isAfternoon) {
    match = colB.match(/^TIET\s*(\d+)/);

    if (match) {
      return Number(match[1]);
    }
  }

  return 0;
};

// =========================================================
// LÀM SẠCH TÊN MÔN HỌC
// =========================================================

const cleanSubjectCell = (value) => {
  const cleaned = getCellText(value)
    .trim()
    .replace(/\s*\d+$/, "")
    .trim();

  return normalizeSubjectName(cleaned);
};

// =========================================================
// HÀM IMPORT CHÍNH
// =========================================================

export const importTKB_GVCN_ALL = async ({
  file,
  db,
  currentDocId,
  existingSchedules = {},
  sheetName = "TKB Toàn Trường",
  weekdays = DEFAULT_WEEKDAYS,
  tietSang = 5,
  tietChieu = 4,
  onProgress,
}) => {
  if (!file) {
    throw new Error("Vui lòng chọn file Excel.");
  }

  if (!currentDocId) {
    throw new Error("Chưa chọn document để lưu!");
  }

  // -------------------------------------------------------
  // 1. ĐỌC FILE EXCEL
  // -------------------------------------------------------

  const arrayBuffer = await file.arrayBuffer();

  const workbook = new ExcelJS.Workbook();

  await workbook.xlsx.load(arrayBuffer);

  const ws =
    workbook.getWorksheet(sheetName) ||
    workbook.worksheets[0];

  if (!ws) {
    throw new Error("Không tìm thấy worksheet trong file Excel");
  }

  // -------------------------------------------------------
  // 2. TÌM TOÀN BỘ DÒNG GVCN
  // -------------------------------------------------------

  const teacherRows = [];

  for (let r = 1; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);

    if (isTeacherRow(row)) {
      teacherRows.push(r);
    }
  }

  const totalBlocks = teacherRows.length;

  if (totalBlocks === 0) {
    throw new Error("Không tìm thấy dòng GVCN trong file Excel!");
  }

  // -------------------------------------------------------
  // 3. GIỮ DỮ LIỆU CŨ
  // -------------------------------------------------------

  const newSchedules = {
    ...(existingSchedules || {}),
  };

  let processed = 0;

  // -------------------------------------------------------
  // 4. DUYỆT TỪNG GIÁO VIÊN
  // -------------------------------------------------------

  for (let index = 0; index < teacherRows.length; index++) {
    const teacherStart = teacherRows[index];

    const teacherEnd =
      index < teacherRows.length - 1
        ? teacherRows[index + 1] - 1
        : ws.rowCount;

    const teacherRow = ws.getRow(teacherStart);

    // Lấy lớp
    const lopName = getClassName(teacherRow);

    if (!lopName) {
      throw new Error(
        `Không xác định được lớp tại dòng ${teacherStart}. Vui lòng kiểm tra dòng GVCN.`
      );
    }

    // -----------------------------------------------------
    // 5. TÌM DÒNG TIÊU ĐỀ CỦA BẢNG TKB
    // -----------------------------------------------------

    let headerRow = 0;

    for (
      let r = teacherStart + 1;
      r <= teacherEnd;
      r++
    ) {
      if (isHeaderRow(ws.getRow(r), weekdays)) {
        headerRow = r;
        break;
      }
    }

    if (!headerRow) {
      throw new Error(
        `Không tìm thấy tiêu đề bảng thời khóa biểu của lớp ${lopName}.`
      );
    }

    // -----------------------------------------------------
    // 6. KHỞI TẠO DỮ LIỆU TKB
    // -----------------------------------------------------

    const scheduleFromExcel = {
      SÁNG: {},
      CHIỀU: {},
    };

    weekdays.forEach((day) => {
      scheduleFromExcel.SÁNG[day] =
        Array(tietSang).fill("");

      scheduleFromExcel.CHIỀU[day] =
        Array(tietChieu).fill("");
    });

    // -----------------------------------------------------
    // 7. QUÉT CÁC DÒNG SAU TIÊU ĐỀ
    // -----------------------------------------------------

    let currentSession = "";

    for (
      let r = headerRow + 1;
      r <= teacherEnd;
      r++
    ) {
      const row = ws.getRow(r);

      const colA = normalizeText(row.getCell(1).value);

      // Nhận diện buổi sáng
      if (colA === "SANG") {
        currentSession = "SÁNG";
        continue;
      }

      // Nhận diện buổi chiều
      if (colA === "CHIEU") {
        currentSession = "CHIỀU";

        // Không continue ở đây vì dòng CHIỀU
        // có thể đồng thời chứa Tiết 1 ở cột B.
      }

      if (!currentSession) continue;

      // Bỏ qua dòng trống, ra chơi, truy bài
      if (isSkipRow(row)) continue;

      // Bỏ qua dòng không có số tiết
      const periodNumber = getPeriodNumber(
        row,
        currentSession === "CHIỀU"
      );

      if (!periodNumber) continue;

      const maxPeriod =
        currentSession === "SÁNG"
          ? tietSang
          : tietChieu;

      if (periodNumber < 1 || periodNumber > maxPeriod) {
        continue;
      }

      // ---------------------------------------------------
      // 8. ĐỌC MÔN HỌC THEO THỨ
      // ---------------------------------------------------

      weekdays.forEach((day, idx) => {
        const subject = cleanSubjectCell(
          row.getCell(4 + idx).value
        );

        scheduleFromExcel[currentSession][day][
          periodNumber - 1
        ] = subject;
      });
    }

    // -----------------------------------------------------
    // 9. CẬP NHẬT DỮ LIỆU LỚP
    // -----------------------------------------------------

    newSchedules[lopName] = scheduleFromExcel;

    processed++;

    // -----------------------------------------------------
    // 10. CẬP NHẬT TIẾN TRÌNH
    // -----------------------------------------------------

    if (typeof onProgress === "function") {
      onProgress({
        progress: Math.round(
          (processed / totalBlocks) * 100
        ),
        lopName,
      });
    }
  }

  // -------------------------------------------------------
  // 11. LƯU FIRESTORE
  // -------------------------------------------------------

  if (db) {
    const gvcnDocRef = doc(
      db,
      "TKB_GVCN",
      currentDocId
    );

    await setDoc(
      gvcnDocRef,
      newSchedules,
      { merge: true }
    );
  }

  // -------------------------------------------------------
  // 12. TRẢ KẾT QUẢ
  // -------------------------------------------------------

  return {
    newSchedules,
    processed,
    totalBlocks,
  };
};