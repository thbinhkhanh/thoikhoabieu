
import ExcelJS from "exceljs";

export const SUBJECT_ALIASES = {
  "am nhac": "Âm nhạc",
  "chao co - hdtn": "Chào cờ - HĐTN",
  "cong nghe": "Công nghệ",
  "dao duc": "Đạo đức",
  "gdtc": "GDTC",
  "hdtn": "HĐTN",
  "tnxh": "TNXH",
  "tn - xh": "TNXH",
  "khoa hoc": "Khoa học",
  "ls - dl": "LS - ĐL",
  "mi thuat": "Mĩ thuật",
  "shl - hdtn": "SHL - HĐTN",
  "tieng anh": "Tiếng Anh",
  "tiengs anh": "Tiếng Anh",
  "tieng viet": "Tiếng Việt",
  "tiengviet": "Tiếng Việt",
  "tin hoc": "Tin học",
  "toan": "Toán",
  "ai": "AI",
  "rkn": "RKN",
};

const DEFAULT_DAYS = ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6"];

// =========================================
// 1. CHUẨN HÓA TÊN GIÁO VIÊN & MÔN HỌC
// =========================================

const stripDiacriticsLower = (str = "") =>
  String(str)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .trim();

export const normalizeTeacherName = (name = "") =>
  stripDiacriticsLower(name).replace(/\s+/g, "_");

const normalizeForMatch = (name = "") =>
  stripDiacriticsLower(name)
    .replace(/_/g, " ")
    .replace(/\s+/g, " ");

// Chuẩn hóa khóa tra cứu môn học
const normalizeSubjectKey = (subject = "") =>
  String(subject)
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/\u00A0/g, " ")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/[–—−]/g, "-")
    .replace(/\s*-\s*/g, " - ")
    .replace(/\s+/g, " ")
    .trim();

// Tạo bảng alias có khóa đã chuẩn hóa
const SUBJECT_ALIAS_LOOKUP = Object.fromEntries(
  Object.entries(SUBJECT_ALIASES).map(([key, value]) => [
    normalizeSubjectKey(key),
    value,
  ])
);

// Chuẩn hóa tên môn học
export const normalizeSubjectName = (subject = "") => {
  const raw = String(subject ?? "")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/\u00A0/g, " ")
    .trim();

  if (!raw) return "";

  const key = normalizeSubjectKey(raw);

  return SUBJECT_ALIAS_LOOKUP[key] || raw;
};

// =========================================
// 2. CHUẨN HÓA NỘI DUNG Ô EXCEL
// =========================================

const getCellText = (value) => {
  if (value === null || value === undefined) return "";

  if (typeof value === "object") {
    if (value.text !== undefined) {
      return String(value.text).trim();
    }

    if (value.richText) {
      return value.richText
        .map((item) => item.text || "")
        .join("")
        .trim();
    }

    if (value.result !== undefined) {
      return String(value.result).trim();
    }

    if (value.hyperlink) {
      return String(value.text || "").trim();
    }
  }

  return String(value).trim();
};

// =========================================
// 3. NHẬN DIỆN TIÊU ĐỀ BẢNG & GIÁO VIÊN
// =========================================

const isScheduleTitle = (value) =>
  /^THỜI KHÓA BIỂU\s*MÔN\b/i.test(getCellText(value));

const getSubjectFromTitle = (title = "") =>
  normalizeSubjectName(
    title.replace(/^THỜI KHÓA BIỂU\s*MÔN\s*/i, "").trim()
  );

const isTeacherLabel = (value) =>
  ["GVBM:", "PHT:", "HT:"].includes(getCellText(value).toUpperCase());

// =========================================
// 4. TẠO LỊCH TRỐNG & CHUẨN HÓA NĂM HỌC
// =========================================

const createEmptyTeacherSchedule = () => {
  const schedule = {};

  for (let day = 2; day <= 6; day++) {
    schedule[`Thứ ${day}`] = {
      morning: Array(5).fill(null),
      afternoon: Array(5).fill(null),
    };
  }

  return schedule;
};

const createEmptyClassSchedule = () => {
  const schedule = { SÁNG: {}, CHIỀU: {} };

  for (let day = 2; day <= 6; day++) {
    schedule.SÁNG[`Thứ ${day}`] = Array(5).fill("");
    schedule.CHIỀU[`Thứ ${day}`] = Array(4).fill("");
  }

  return schedule;
};

const normalizeSchoolYear = (value = "") => {
  const match = String(value).match(/20\d{2}\s*[-–]\s*20\d{2}/);

  return match
    ? match[0].replace(/\s+/g, "").replace("–", "-")
    : "";
};

// =========================================
// 5. TÌM CỘT THỨ TRONG DÒNG TIÊU ĐỀ
// =========================================

const findDayColumns = (worksheet, startRow, maxEndRow) => {
  let endRow = maxEndRow;

  for (let r = startRow + 1; r <= maxEndRow; r++) {
    if (isScheduleTitle(worksheet.getRow(r).getCell(1).value)) {
      endRow = r - 1;
      break;
    }
  }

  for (let rowNumber = startRow; rowNumber <= endRow; rowNumber++) {
    const row = worksheet.getRow(rowNumber);
    const columns = {};

    for (let col = 1; col <= worksheet.columnCount; col++) {
      const text = getCellText(row.getCell(col).value)
        .toUpperCase()
        .replace(/\s+/g, " ")
        .trim();

      const match = text.match(/^THỨ\s*([2-6])$/);

      if (match) {
        columns[Number(match[1])] = col;
      }
    }

    if ([2, 3, 4, 5, 6].every((day) => columns[day])) {
      return columns;
    }
  }

  return { 2: 4, 3: 5, 4: 6, 5: 7, 6: 8 };
};

// =========================================
// 6. TẠO CONTEXT & LƯU LOCALSTORAGE
// =========================================

const createContextData = (importedTeachers) => {
  const rows = Object.entries(importedTeachers).map(
    ([id, teacherSchedule]) => ({
      id,
      hoTen: teacherSchedule.hoTen || id,
    })
  );

  const selectedGV = rows[0]?.hoTen || "";
  const firstTeacherKey = rows[0]?.id;

  const firstTeacherSchedule = firstTeacherKey
    ? importedTeachers[firstTeacherKey]
    : null;

  const schedule = { SÁNG: {}, CHIỀU: {} };

  for (let dayNumber = 2; dayNumber <= 6; dayNumber++) {
    const day = `Thứ ${dayNumber}`;

    schedule.SÁNG[day] = [
      ...(firstTeacherSchedule?.[day]?.morning ||
        Array(5).fill(null)),
    ];

    schedule.CHIỀU[day] = [
      ...(firstTeacherSchedule?.[day]?.afternoon ||
        Array(5).fill(null)),
    ].slice(0, 4);
  }

  const lopOptions = Array.from(
    new Set(
      Object.values(importedTeachers).flatMap(
        (teacherSchedule) =>
          Object.values(teacherSchedule).flatMap(
            (daySchedule) =>
              ["morning", "afternoon"].flatMap(
                (session) =>
                  (daySchedule[session] || [])
                    .filter((slot) => slot?.class)
                    .map((slot) =>
                      String(slot.class).trim()
                    )
              )
          )
      )
    )
  ).sort((a, b) => a.localeCompare(b, "vi"));

  return {
    tkbRows: rows,
    selectedGV,
    schedule,
    lopOptions,
  };
};

const saveContextToLocalStorage = (contextData) => {
  if (
    typeof window === "undefined" ||
    !window.localStorage
  ) {
    return false;
  }

  const {
    tkbRows,
    selectedGV,
    schedule,
    lopOptions,
  } = contextData;

  localStorage.setItem("tkbRows", JSON.stringify(tkbRows));
  localStorage.setItem("selectedGV", selectedGV);
  localStorage.setItem("schedule", JSON.stringify(schedule));
  localStorage.setItem("lopOptions", JSON.stringify(lopOptions));

  return true;
};

// =========================================
// 7. IMPORT THỜI KHÓA BIỂU BỘ MÔN
// =========================================

export const importTKB_GVBM = async (
  file,
  { fallbackSchoolYear = "", saveToStorage = true } = {}
) => {
  if (!file) {
    throw new Error("Vui lòng chọn file Excel.");
  }

  const workbook = new ExcelJS.Workbook();
  const buffer = await file.arrayBuffer();

  await workbook.xlsx.load(buffer);

  const worksheet = workbook.worksheets[0];

  if (!worksheet) {
    throw new Error("File Excel không có sheet dữ liệu.");
  }

  const tkb = {};
  const teacherNames = new Map();
  const teacherSubjects = new Map();

  let schoolYear = "";
  let appliedDate = "";

  let currentSubject = "";
  let currentTeacher = "";
  let currentTeacherKey = "";
  let currentSession = "";

  let dayColumns = {
    2: 4,
    3: 5,
    4: 6,
    5: 7,
    6: 8,
  };

  for (
    let rowNumber = 1;
    rowNumber <= worksheet.rowCount;
    rowNumber++
  ) {
    const row = worksheet.getRow(rowNumber);

    const colA = getCellText(row.getCell(1).value);
    const colB = getCellText(row.getCell(2).value);

    if (/^NĂM HỌC\s*:/i.test(colA)) {
      schoolYear = colA.replace(/^NĂM HỌC\s*:/i, "").trim();
    }

    if (/^Ngày\s+áp dụng\s*:/i.test(colA)) {
      appliedDate = colA.replace(/^Ngày\s+áp dụng\s*:/i, "").trim();
    }

    if (isScheduleTitle(row.getCell(1).value)) {
      currentSubject = getSubjectFromTitle(colA);

      currentTeacher = "";
      currentTeacherKey = "";
      currentSession = "";

      dayColumns = findDayColumns(
        worksheet,
        rowNumber,
        Math.min(rowNumber + 10, worksheet.rowCount)
      );

      continue;
    }

    if (isTeacherLabel(colA)) {
      currentTeacher = colB;
      currentTeacherKey = normalizeTeacherName(currentTeacher);
      currentSession = "";

      if (!currentTeacherKey) continue;

      if (!tkb[currentTeacherKey]) {
        tkb[currentTeacherKey] =
          createEmptyTeacherSchedule();
      }

      teacherNames.set(currentTeacherKey, currentTeacher);

      if (!teacherSubjects.has(currentTeacherKey)) {
        teacherSubjects.set(currentTeacherKey, new Set());
      }

      if (currentSubject) {
        teacherSubjects
          .get(currentTeacherKey)
          .add(currentSubject);
      }

      continue;
    }

    if (!currentTeacherKey) continue;

    const sessionText = stripDiacriticsLower(colA).toUpperCase();

    if (sessionText === "SANG") {
      currentSession = "morning";
    } else if (sessionText === "CHIEU") {
      currentSession = "afternoon";
    }

    const periodText = /^Tiết\s*(\d+)/i.test(colA)
      ? colA
      : colB;

    const periodMatch = periodText.match(/^Tiết\s*(\d+)/i);

    if (!periodMatch || !currentSession) continue;

    const periodNumber = Number(periodMatch[1]);
    const periodIndex = periodNumber - 1;

    if (periodIndex < 0 || periodIndex >= 5) continue;

    for (let dayNumber = 2; dayNumber <= 6; dayNumber++) {
      const col = dayColumns[dayNumber];

      if (!col) continue;

      const day = `Thứ ${dayNumber}`;
      const cellValue = getCellText(row.getCell(col).value);

      if (!cellValue) continue;

      const upperValue = cellValue.toUpperCase();

      if (
        upperValue.includes("RA CHƠI") ||
        upperValue.includes("TRUY BÀI")
      ) {
        continue;
      }

      const classMatch = cellValue.match(/^\d+\s*\.\s*\d+$/);

      if (!classMatch) {
        console.warn("⚠️ Bỏ qua ô không phải tên lớp:", {
          rowNumber,
          day,
          cellValue,
        });

        continue;
      }

      const className = cellValue.replace(/\s+/g, "");

      tkb[currentTeacherKey][day][currentSession][periodIndex] = {
        class: className,
        subject: normalizeSubjectName(currentSubject),
        period: periodNumber,
      };
    }
  }

  if (Object.keys(tkb).length === 0) {
    throw new Error(
      "Không tìm thấy bảng thời khóa biểu có tên giáo viên trong file."
    );
  }

  const finalSchoolYear =
    normalizeSchoolYear(schoolYear) ||
    normalizeSchoolYear(fallbackSchoolYear);

  const teachers = Array.from(teacherNames.values());
  const importedTeachers = {};

  teacherNames.forEach((teacherName, teacherKey) => {
    const teacherSchedule = tkb[teacherKey];

    Object.keys(teacherSchedule).forEach((day) => {
      ["morning", "afternoon"].forEach((session) => {
        teacherSchedule[day][session] =
          (teacherSchedule[day][session] || []).map((slot) => {
            if (!slot) return null;

            return {
              ...slot,
              subject: normalizeSubjectName(slot.subject || ""),
            };
          });
      });
    });

    importedTeachers[teacherKey] = {
      ...teacherSchedule,
      hoTen: teacherName,
      subjects: Array.from(
        teacherSubjects.get(teacherKey) || []
      ).map(normalizeSubjectName),
    };
  });

  // === TỔNG HỢP TKB THEO LỚP ===
  const importedClasses = {};

  Object.values(importedTeachers).forEach((teacherSchedule) => {
    for (let dayNumber = 2; dayNumber <= 6; dayNumber++) {
      const day = `Thứ ${dayNumber}`;

      ["morning", "afternoon"].forEach((session) => {
        const sessionLabel =
          session === "morning" ? "SÁNG" : "CHIỀU";

        const periods =
          teacherSchedule?.[day]?.[session] || [];

        periods.forEach((slot, index) => {
          if (!slot?.class) return;

          const className = String(slot.class).trim();

          if (!importedClasses[className]) {
            importedClasses[className] =
              createEmptyClassSchedule();
          }

          const targetArray =
            importedClasses[className][sessionLabel][day];

          if (index < targetArray.length) {
            targetArray[index] = normalizeSubjectName(
              slot.subject || ""
            );
          }
        });
      });
    }
  });

  const contextData = createContextData(importedTeachers);

  const saved = saveToStorage
    ? saveContextToLocalStorage(contextData)
    : false;

  const subjects = Array.from(
    new Set(
      Array.from(teacherSubjects.values()).flatMap(
        (subjectSet) =>
          Array.from(subjectSet).map(normalizeSubjectName)
      )
    )
  ).filter(Boolean);

  return {
    tkb,
    teachers,
    schoolYear: finalSchoolYear,
    appliedDate,
    subject: subjects.join(", "),
    subjects,
    importedTeachers,
    importedClasses,
    contextData,
    savedTo: saved ? "localStorage" : "none",
  };
};

// =========================================
// 8. TỔNG HỢP DỮ LIỆU CHO HANDLE IMPORT
// GHI ĐÈ DỮ LIỆU CŨ
// =========================================

export const buildImportedTKBState = async ({
  file,
  convertHoTenToId,
  existingRows = [],
  existingScheduleByDoc = {},
  currentDocId,
  days = DEFAULT_DAYS,
}) => {
  if (!file) {
    throw new Error("Vui lòng chọn file Excel.");
  }

  if (!currentDocId) {
    throw new Error(
      "Vui lòng chọn thời khóa biểu trước khi import Excel."
    );
  }

  // Chỉ sử dụng một hàm import cho tất cả file Excel
  const result = await importTKB_GVBM(file);

  if (!result?.tkb || !result.teachers?.length) {
    throw new Error(
      "File Excel không có dữ liệu thời khóa biểu hợp lệ."
    );
  }

  // === CHUẨN HÓA TOÀN BỘ TKB IMPORT ===
  const normalizedTkb = {};

  Object.entries(result.tkb).forEach(([key, teacherSched]) => {
    const nextSched = {};

    days.forEach((day) => {
      const dayData = teacherSched?.[day] || {};

      nextSched[day] = {
        morning: (dayData.morning || []).map((slot) => {
          if (!slot) return null;

          return {
            ...slot,
            subject: normalizeSubjectName(slot.subject || ""),
          };
        }),

        afternoon: (dayData.afternoon || []).map((slot) => {
          if (!slot) return null;

          return {
            ...slot,
            subject: normalizeSubjectName(slot.subject || ""),
          };
        }),
      };
    });

    normalizedTkb[key] = nextSched;
  });

  // === GHÉP TÊN GV VỚI DỮ LIỆU TKB ===
  const importedTeachers = {};

  result.teachers.forEach((teacherName) => {
    const sourceEntry = Object.entries(normalizedTkb).find(
      ([key]) =>
        normalizeForMatch(key) ===
        normalizeForMatch(teacherName)
    );

    if (!sourceEntry) {
      console.warn(
        "Không tìm thấy dữ liệu TKB của:",
        teacherName
      );

      return;
    }

    const gvId = convertHoTenToId(teacherName);
    const sourceSchedule = sourceEntry[1];

    importedTeachers[gvId] = {
      ...sourceSchedule,
      hoTen: teacherName,
      subjects: (
        result.importedTeachers?.[sourceEntry[0]]?.subjects ||
        result.subjects ||
        []
      ).map(normalizeSubjectName),
    };
  });

  if (Object.keys(importedTeachers).length === 0) {
    throw new Error(
      "Không ghép được dữ liệu thời khóa biểu với tên giáo viên."
    );
  }

  const subject = normalizeSubjectName(result.subject || "");

  const importedSubjects =
    Array.isArray(result.subjects) && result.subjects.length
      ? Array.from(
          new Set(
            result.subjects
              .map(normalizeSubjectName)
              .filter(Boolean)
          )
        )
      : subject
        ? [subject]
        : [];

  // === CẬP NHẬT DANH SÁCH GIÁO VIÊN ===
  const updatedRows = [...existingRows];

  result.teachers.forEach((teacherName) => {
    const teacherId = convertHoTenToId(teacherName);

    const teacherSubjectsList =
      importedTeachers[teacherId]?.subjects
        ?.map(normalizeSubjectName)
        .filter(Boolean) || importedSubjects;

    const existingIndex = updatedRows.findIndex(
      (item) =>
        normalizeForMatch(item.hoTen) ===
        normalizeForMatch(teacherName)
    );

    if (existingIndex >= 0) {
      updatedRows[existingIndex] = {
        ...updatedRows[existingIndex],
        monHoc: teacherSubjectsList,
        monDay: teacherSubjectsList,
      };
    } else {
      updatedRows.push({
        stt: updatedRows.length + 1,
        hoTen: teacherName,
        monHoc: teacherSubjectsList,
        monDay: teacherSubjectsList,
      });
    }
  });

  updatedRows.sort((a, b) =>
    a.hoTen.localeCompare(b.hoTen, "vi")
  );

  updatedRows.forEach((row, idx) => {
    row.stt = idx + 1;
  });

  // === GHI ĐÈ LỊCH CỦA GV ĐƯỢC IMPORT ===
  const oldSchedule =
    existingScheduleByDoc?.[currentDocId] || {};

  const updatedDocSchedule = {
    ...oldSchedule,
    ...importedTeachers,
  };

  // === LẤY GV ĐẦU TIÊN ĐỂ HIỂN THỊ ===
  const firstTeacher = result.teachers.find((teacherName) => {
    const teacherId = convertHoTenToId(teacherName);

    return Boolean(importedTeachers[teacherId]);
  });

  if (!firstTeacher) {
    throw new Error(
      "Không tìm thấy giáo viên có thời khóa biểu hợp lệ."
    );
  }

  const firstTeacherId = convertHoTenToId(firstTeacher);
  const firstSchedule = importedTeachers[firstTeacherId];

  const displaySchedule = {
    SÁNG: {},
    CHIỀU: {},
  };

  days.forEach((day) => {
    displaySchedule.SÁNG[day] = Array.from(
      { length: 5 },
      (_, index) =>
        firstSchedule?.[day]?.morning?.[index] ?? null
    );

    displaySchedule.CHIỀU[day] = Array.from(
      { length: 4 },
      (_, index) =>
        firstSchedule?.[day]?.afternoon?.[index] ?? null
    );
  });

  // === TỔNG HỢP LỚP ===
  const importedClasses = [];

  Object.values(importedTeachers).forEach((teacherSchedule) => {
    days.forEach((day) => {
      ["morning", "afternoon"].forEach((session) => {
        const periods =
          teacherSchedule?.[day]?.[session] || [];

        periods.forEach((slot) => {
          if (slot?.class) {
            importedClasses.push(
              String(slot.class).trim()
            );
          }
        });
      });
    });
  });

  const uniqueClasses = Array.from(
    new Set(importedClasses)
  ).sort((a, b) => a.localeCompare(b, "vi"));

  return {
    importedTeachers,
    updatedRows,
    updatedDocSchedule,
    firstTeacher,
    subject,
    displaySchedule,
    uniqueClasses,
    savedTo: result.savedTo || "localStorage",
  };
};
