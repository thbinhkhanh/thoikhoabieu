import ExcelJS from "exceljs";
import { doc, setDoc } from "firebase/firestore";
import { normalizeSubjectName } from "./importTKB_GVBM";

const DEFAULT_WEEKDAYS = ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6"];
const DEFAULT_PERIODS_BY_SESSION = {
  SÁNG: 5,
  CHIỀU: 4,
};

const getCellText = (value) => {
  if (value === null || value === undefined) return "";

  if (typeof value === "object") {
    if (value.richText) {
      return value.richText.map((item) => item.text || "").join("");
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

const getPeriodNumber = (row) => {
  const marker = getCellText(row.getCell(2).value).trim().toUpperCase();
  const match = marker.match(/^TIẾT\s*(\d+)/);
  return match ? Number(match[1]) : null;
};

const cleanRawSubject = (value) =>
  normalizeSubjectName(
    getCellText(value)
      .trim()
      .replace(/\s*\*\d+\s*$/, "")
      .trim()
  );

const findClassBlocks = (ws, { blockHeight = 43, classRowOffset = 6 } = {}) => {
  const classBlocks = [];

  for (
    let startRow = 1;
    startRow + classRowOffset <= ws.rowCount;
    startRow += blockHeight
  ) {
    const classRow = startRow + classRowOffset;
    const classText = getCellText(ws.getCell(classRow, 8).value).trim();

    if (!classText) continue;

    const className = classText.slice(-3).trim();
    if (!/^\d\.\d$/.test(className)) {
      console.log(`Không nhận diện được lớp tại hàng ${classRow}:`, classText);
      continue;
    }

    classBlocks.push({ startRow, className });
  }

  return classBlocks;
};

export const parseTKB_GVCN_Excel = async (
  file,
  {
    blockHeight = 43,
    classRowOffset = 6,
    weekdays = DEFAULT_WEEKDAYS,
    periodsBySession = DEFAULT_PERIODS_BY_SESSION,
    onProgress,
  } = {}
) => {
  if (!file) {
    throw new Error("Vui lòng chọn file Excel.");
  }

  const workbook = new ExcelJS.Workbook();
  const buffer = await file.arrayBuffer();
  await workbook.xlsx.load(buffer);

  const ws = workbook.worksheets[0];
  if (!ws) {
    throw new Error("File Excel không có trang tính.");
  }

  const classBlocks = findClassBlocks(ws, { blockHeight, classRowOffset });
  if (classBlocks.length === 0) {
    throw new Error("Không tìm thấy thông tin lớp học trong file Excel.");
  }

  const importedSchedules = {};

  for (let index = 0; index < classBlocks.length; index++) {
    const { startRow, className } = classBlocks[index];
    const endRow = Math.min(startRow + blockHeight - 1, ws.rowCount);

    const schedule = {
      SÁNG: {},
      CHIỀU: {},
    };

    ["SÁNG", "CHIỀU"].forEach((session) => {
      weekdays.forEach((day) => {
        schedule[session][day] = Array(periodsBySession[session]).fill("");
      });
    });

    let currentSession = "";

    for (let rowNumber = startRow; rowNumber <= endRow; rowNumber++) {
      const row = ws.getRow(rowNumber);
      const sessionText = getCellText(row.getCell(1).value).trim().toUpperCase();

      if (sessionText.includes("SÁNG")) {
        currentSession = "SÁNG";
      } else if (sessionText.includes("CHIỀU")) {
        currentSession = "CHIỀU";
      }

      if (!currentSession) continue;

      const periodNumber = getPeriodNumber(row);
      if (!periodNumber) continue;

      const maxPeriods = periodsBySession[currentSession];
      if (periodNumber < 1 || periodNumber > maxPeriods) continue;

      weekdays.forEach((day, dayIndex) => {
        schedule[currentSession][day][periodNumber - 1] = cleanRawSubject(
          row.getCell(4 + dayIndex).value
        );
      });
    }

    importedSchedules[className] = schedule;

    if (typeof onProgress === "function") {
      onProgress(Math.round(((index + 1) / classBlocks.length) * 100));
    }
  }

  return {
    importedSchedules,
    classCount: classBlocks.length,
    classBlocks,
  };
};

export const syncTKB_GVCNToFirestoreBackground = ({
  db,
  currentDocId,
  importedSchedules,
  onSuccess,
  onError,
}) => {
  if (!db || !currentDocId || !importedSchedules) {
    return;
  }

  const gvcnDocRef = doc(db, "TKB_GVCN", currentDocId);

  setDoc(gvcnDocRef, importedSchedules, { merge: true })
    .then(() => {
      if (typeof onSuccess === "function") {
        onSuccess();
      }
    })
    .catch((err) => {
      console.error("Lỗi đồng bộ nền TKB_GVCN lên Firestore:", err);
      if (typeof onError === "function") {
        onError(err);
      }
    });
};