// =========================================================
  // IMPORT EXCEL - Từ TKB mẫu mới (ONline) - Lưu firestore
  // =========================================================
  
import ExcelJS from "exceljs";
import { doc, setDoc } from "firebase/firestore";
import { normalizeSubjectName } from "./importTKB_GVBM";

const DEFAULT_WEEKDAYS = ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6"];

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

const rowHasRaChoi = (row) => {
  if (!row) return false;

  for (let c = 1; c <= 30; c++) {
    const text = getCellText(row.getCell(c).value);
    if (text && text.toUpperCase().includes("RA CHƠI")) {
      return true;
    }
  }

  return false;
};

const cleanSubjectCell = (value) => {
  const cleaned = getCellText(value)
    .trim()
    .replace(/\s*\d+$/, "")
    .trim();

  return normalizeSubjectName(cleaned);
};

export const importTKB_GVCN_ALL = async ({
  file,
  db,
  currentDocId,
  existingSchedules = {},
  sheetName = "TKB Toàn Trường",
  weekdays = DEFAULT_WEEKDAYS,
  blockHeight = 35,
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

  const arrayBuffer = await file.arrayBuffer();
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(arrayBuffer);

  const ws = workbook.getWorksheet(sheetName) || workbook.worksheets[0];
  if (!ws) {
    throw new Error("Không tìm thấy worksheet trong file Excel");
  }

  let totalBlocks = 0;
  let tmpOffset = 0;
  while (true) {
    const cell = ws.getCell(`E${7 + tmpOffset}`);
    if (!cell || !cell.value) break;
    totalBlocks++;
    tmpOffset += blockHeight;
  }

  const newSchedules = { ...(existingSchedules || {}) };
  let offset = 0;
  let processed = 0;

  while (true) {
    const lopCell = ws.getCell(`E${7 + offset}`);
    if (!lopCell || !lopCell.value) break;

    const lopText = getCellText(lopCell.value).trim();
    const match = lopText.match(/(\d+\.\d+)$/);
    if (!match) {
      offset += blockHeight;
      continue;
    }

    const lopName = match[1];
    const scheduleFromExcel = { SÁNG: {}, CHIỀU: {} };

    weekdays.forEach((day) => {
      scheduleFromExcel.SÁNG[day] = [];
      scheduleFromExcel.CHIỀU[day] = [];
    });

    // --- Lấy Sáng ---
    let scanRow = 10 + offset;
    let collected = 0;
    while (collected < tietSang && scanRow <= offset + blockHeight) {
      const row = ws.getRow(scanRow);
      if (rowHasRaChoi(row)) {
        scanRow++;
        continue;
      }

      const marker = getCellText(row.getCell(4).value).trim().toUpperCase();
      if (marker === "TRUY BÀI") {
        scanRow++;
        continue;
      }

      weekdays.forEach((day, idx) => {
        scheduleFromExcel.SÁNG[day].push(
          cleanSubjectCell(row.getCell(4 + idx).value)
        );
      });

      collected++;
      scanRow++;
    }

    // --- Bỏ qua phần ngăn cách / truy bài / ra chơi giữa buổi sáng và chiều ---
    while (scanRow <= offset + blockHeight) {
      const row = ws.getRow(scanRow);
      const marker = getCellText(row.getCell(4).value).trim().toUpperCase();
      if (marker !== "TRUY BÀI" && !rowHasRaChoi(row)) {
        break;
      }
      scanRow++;
    }

    // --- Lấy Chiều ---
    let collectedAf = 0;
    while (collectedAf < tietChieu && scanRow <= offset + blockHeight) {
      const row = ws.getRow(scanRow);
      if (rowHasRaChoi(row)) {
        scanRow++;
        continue;
      }

      const marker = getCellText(row.getCell(4).value).trim().toUpperCase();
      if (marker === "TRUY BÀI") {
        scanRow++;
        continue;
      }

      weekdays.forEach((day, idx) => {
        scheduleFromExcel.CHIỀU[day].push(
          cleanSubjectCell(row.getCell(4 + idx).value)
        );
      });

      collectedAf++;
      scanRow++;
    }

    // --- Pad đủ độ dài ---
    weekdays.forEach((day) => {
      while (scheduleFromExcel.SÁNG[day].length < tietSang) {
        scheduleFromExcel.SÁNG[day].push("");
      }
      while (scheduleFromExcel.CHIỀU[day].length < tietChieu) {
        scheduleFromExcel.CHIỀU[day].push("");
      }
    });

    newSchedules[lopName] = scheduleFromExcel;
    processed++;

    if (typeof onProgress === "function") {
      onProgress({
        progress:
          totalBlocks > 0 ? Math.round((processed / totalBlocks) * 100) : 100,
        lopName,
      });
    }

    offset += blockHeight;
  }

  if (db) {
    const gvcnDocRef = doc(db, "TKB_GVCN", currentDocId);
    await setDoc(gvcnDocRef, newSchedules, { merge: true });
  }

  return {
    newSchedules,
    processed,
    totalBlocks,
  };
};