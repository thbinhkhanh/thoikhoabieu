import ExcelJS from "exceljs";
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

export const parseTKB_ToanTruong_Excel = async (
  file,
  {
    sheetName = "TKB Toàn Trường",
    weekdays = DEFAULT_WEEKDAYS,
    blockHeight = 47,
    tietSang = 5,
    tietChieu = 4,
    onClassImported,
  } = {}
) => {
  if (!file) {
    throw new Error("Vui lòng chọn file Excel.");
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

  const importedSchedules = {};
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
    const scheduleFromExcel = {
      SÁNG: {},
      CHIỀU: {},
    };

    weekdays.forEach((day) => {
      scheduleFromExcel.SÁNG[day] = [];
      scheduleFromExcel.CHIỀU[day] = [];
    });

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

    while (scanRow <= offset + blockHeight) {
      const row = ws.getRow(scanRow);
      const marker = getCellText(row.getCell(4).value).trim().toUpperCase();

      if (marker !== "TRUY BÀI" && !rowHasRaChoi(row)) {
        break;
      }

      scanRow++;
    }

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

    weekdays.forEach((day) => {
      while (scheduleFromExcel.SÁNG[day].length < tietSang) {
        scheduleFromExcel.SÁNG[day].push("");
      }
      while (scheduleFromExcel.CHIỀU[day].length < tietChieu) {
        scheduleFromExcel.CHIỀU[day].push("");
      }
    });

    importedSchedules[lopName] = scheduleFromExcel;
    processed++;

    if (typeof onClassImported === "function") {
      onClassImported({
        lopName,
        schedule: scheduleFromExcel,
        processed,
        totalBlocks,
        progress:
          totalBlocks > 0 ? Math.round((processed / totalBlocks) * 100) : 100,
      });
    }

    offset += blockHeight;
  }

  return {
    importedSchedules,
    classCount: Object.keys(importedSchedules).length,
  };
};