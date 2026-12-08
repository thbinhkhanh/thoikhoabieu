
import React, { useState, useEffect } from "react";
import {
  Box,
  Typography,
  Paper,
  Grid,
  TextField,
  MenuItem,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  TableContainer,
  CircularProgress,
  Button,
  Select,
  LinearProgress,
  IconButton,
  Tooltip
} from "@mui/material";

import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc
} from "firebase/firestore";

import { db } from "../firebase";
import { useGVCN } from "../contexts/ContextGVCN";
import { monHocContext } from "../contexts/monHocContext";
import { useSchedule } from "../contexts/ScheduleContext";
import UploadFileIcon from "@mui/icons-material/UploadFile";
import ExcelJS from "exceljs";

import {
  parseTKB_GVCN_Excel,
  syncTKB_GVCNToFirestoreBackground,
} from "../utils/importTKB_GVCN";

import { importTKB_GVCN_ALL} from "../utils/importTKB_GVCN_ALL_ONLINE";

const days = ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6"];

// Chuẩn hóa tên môn học theo danh sách chuẩn
const normalizeSubjectDisplay = (value) => {
  if (value === null || value === undefined) return "";

  const subject = String(value)
    .normalize("NFC")
    .trim()
    .replace(/[_]/g, "-")
    .replace(/[–—−]/g, "-")
    .replace(/\s*-\s*/g, "-")
    .replace(/\s+/g, " ");

  const key = subject.toLocaleLowerCase("vi");

  const subjectMap = {
    "âm nhạc": "Âm nhạc",
    "chào cờ-hđtn": "Chào cờ - HĐTN",
    "công nghệ": "Công nghệ",
    "đạo đức": "Đạo đức",
    "gdtc": "GDTC",
    "hđtn": "HĐTN",
    "tnxh": "TNXH",
    "tn-xh": "TNXH",
    "khoa học": "Khoa học",
    "ls-đl": "LS - ĐL",
    "mĩ thuật": "Mĩ thuật",
    "shl-hđtn": "SHL - HĐTN",
    "hđtn-shl": "SHL - HĐTN",
    "tiếng anh": "Tiếng Anh",
    "tiếng việt": "Tiếng Việt",
    "tin học": "Tin học",
    "toán": "Toán",
    "ai": "AI",
    "rkn": "RKN",
  };

  return subjectMap[key] || subject;
};

const periodsBySession = {
  SÁNG: [1, 2, 3, 4, 5],
  CHIỀU: [1, 2, 3, 4],
};

const defaultSchedule = {
  SÁNG: {
    "Thứ 2": ["", "", "", "", ""],
    "Thứ 3": ["", "", "", "", ""],
    "Thứ 4": ["", "", "", "", ""],
    "Thứ 5": ["", "", "", "", ""],
    "Thứ 6": ["", "", "", "", ""]
  },
  CHIỀU: {
    "Thứ 2": ["", "", "", "", ""],
    "Thứ 3": ["", "", "", "", ""],
    "Thứ 4": ["", "", "", "", ""],
    "Thứ 5": ["", "", "", "", ""],
    "Thứ 6": ["", "", "", "", ""]
  },
};

// Dữ liệu lớp theo khối
const khoiLopData = {
  1: ["1.1", "1.2", "1.3", "1.4", "1.5", "1.6", "1.7"],
  2: ["2.1", "2.2", "2.3", "2.4", "2.5", "2.6", "2.7"],
  3: ["3.1", "3.2", "3.3", "3.4", "3.5", "3.6", "3.7", "3.8"],
  4: ["4.1", "4.2", "4.3", "4.4", "4.5", "4.6", "4.7", "4.8"],
  5: ["5.1", "5.2", "5.3", "5.4", "5.5", "5.6", "5.7", "5.8"],
};

const scheduleContext = {};

export default function XepTKB_GVCN({ setSaveHandler }) {
  const [rows, setRows] = useState([]);
  const [khoi, setKhoi] = useState("1");
  const [lop, setLop] = useState(khoiLopData["1"][0]);
  const [schedule, setSchedule] = useState(defaultSchedule);
  const [loading, setLoading] = useState(false);
  const [danhSachMonHoc, setDanhSachMonHoc] = useState([]);

  const {
    contextRows,
    setContextRows,
    contextSchedule,
    setContextSchedule,
    allSchedules,
    setAllSchedules,
    contextMonHoc,
    setContextMonHoc
  } = useGVCN();

  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState(0);
  const [tenLop, setTenLop] = useState("");
  const [giaoVienId, setGiaoVienId] = useState("");

  const {
    tkbAllTeachers,
    currentDocId,
    selectedFileId,
    setTkbAllTeachers
  } = useSchedule();

  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState(0);
  const [importClass, setImportClass] = useState("");

  const handleChange = (session, day, idx, value) => {
    const newSchedule = { ...schedule };
    newSchedule[session] = { ...newSchedule[session] };
    newSchedule[session][day] = [...newSchedule[session][day]];
    newSchedule[session][day][idx] = value;
    setSchedule(newSchedule);
  };

  const fetchMonHocTheoLop = async (tenLopRaw, db, setDanhSachMonHoc) => {
    const tenLop = typeof tenLopRaw === "string"
      ? tenLopRaw.trim()
      : tenLopRaw?.value?.trim() || "";

    if (!tenLop) {
      setDanhSachMonHoc([]);
      return;
    }

    const khoi = `K${tenLop.split(".")[0]}`;

    try {
      let monHocGoc = monHocContext[khoi];

      if (monHocGoc && monHocGoc.length > 0) {
        // Lấy môn học từ context
      } else {
        const monHocRef = doc(db, "MONHOC_2025-2026", khoi);
        const monHocSnap = await getDoc(monHocRef);

        monHocGoc = monHocSnap.exists()
          ? monHocSnap.data().monHoc || []
          : [];

        monHocContext[khoi] = monHocGoc;
      }

      const phanCongCollection = collection(db, "PHANCONG_2025-2026");
      const phanCongDocs = await getDocs(phanCongCollection);
      const monDaPhanCong = [];

      phanCongDocs.forEach(docSnap => {
        const data = docSnap.data();
        const phanCong = data.phanCong || {};

        Object.entries(phanCong).forEach(([mon, dsLop]) => {
          if (Array.isArray(dsLop) && dsLop.includes(tenLop)) {
            monDaPhanCong.push(mon);
          }
        });
      });

      const monDaPhanCongChuan = new Set(
        monDaPhanCong.map(normalizeSubjectDisplay)
      );

      const monHocLoc = [
        ...new Set(
          monHocGoc
            .map(normalizeSubjectDisplay)
            .filter(mon => mon && !monDaPhanCongChuan.has(mon))
        )
      ];

      setDanhSachMonHoc(monHocLoc);

    } catch (err) {
      console.error("Lỗi lấy danh sách môn học:", err);
      setDanhSachMonHoc([]);
    }
  };

  useEffect(() => {
    if (lop?.trim()) {
      fetchMonHocTheoLop(lop.trim(), db, setDanhSachMonHoc);
    } else {
      console.warn("Chưa đủ dữ liệu để gọi fetchMonHocTheoLop:", { lop });
    }
  }, [lop]);

  // Fetch tên GVCN và lớp dạy từ Firestore nếu context rỗng
  const fetchData = async () => {
    if (contextRows && contextRows.length > 0) {
      setRows(contextRows);
      return;
    }

    setLoading(true);

    try {
      const querySnapshot = await getDocs(
        collection(db, "GVCN_2025-2026")
      );

      let data = querySnapshot.docs
        .map(doc => {
          const { hoTen, lop } = doc.data();
          return { hoTen, lop };
        })
        .filter(item => item.hoTen && item.lop);

      data.sort((a, b) =>
        a.lop.localeCompare(b.lop, "vi", { sensitivity: "base" })
      );

      data = data.map((item, index) => ({
        ...item,
        stt: index + 1
      }));

      setRows(data);
      setContextRows(data);

    } catch (err) {
      console.error("Lỗi khi tải dữ liệu GVCN từ Firestore:", err);
    }

    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  const fetchAllSchedules = async () => {
    if (!currentDocId) return;

    try {
      const gvcnDocRef = doc(db, "TKB_GVCN", currentDocId);
      const gvcnSnap = await getDoc(gvcnDocRef);

      if (gvcnSnap.exists()) {
        const gvcnData = gvcnSnap.data();

        const loadedData = {};

        Object.entries(gvcnData).forEach(([lopName, scheduleData]) => {
          loadedData[lopName] = scheduleData;
        });

        setContextSchedule(loadedData);

        if (lop && loadedData[lop]) {
          setSchedule(loadedData[lop]);
        }

      } else {
        console.warn(
          "Không tìm thấy document TKB_GVCN",
          currentDocId
        );
      }

    } catch (error) {
      console.error("Lỗi load toàn bộ TKB_GVCN:", error);
    }
  };

  useEffect(() => {
    if (!currentDocId) return;
    fetchAllSchedules();
  }, [currentDocId]);

  const vietTatMon = {
    "ÂN": "Âm nhạc",
    "MT": "Mĩ thuật",
    "ĐĐ": "Đạo đức",
  };

  const getGVBMFromContext = (
    baseSchedule,
    lopName,
    currentDocId,
    tkbAllTeachers
  ) => {
    try {
      const gvbmData = tkbAllTeachers?.[currentDocId];

      if (!gvbmData) {
        console.warn(
          `[getGVBMFromContext] Không tìm thấy dữ liệu GVBM cho file ${currentDocId}`
        );
        return baseSchedule;
      }

      const mergedSchedule = JSON.parse(
        JSON.stringify(baseSchedule)
      );

      ["SÁNG", "CHIỀU"].forEach(session => {
        mergedSchedule[session] ||= {};

        days.forEach(day => {
          mergedSchedule[session][day] ||= [];
        });
      });

      const gvbmSubjects = new Set();

      Object.values(gvbmData).forEach(gvSchedule => {
        days.forEach(day => {
          const dayData = gvSchedule[day];
          if (!dayData) return;

          [
            ...(dayData.morning || []),
            ...(dayData.afternoon || [])
          ].forEach(slot => {
            if (slot?.subject) {
              gvbmSubjects.add(slot.subject);
            }
          });
        });
      });

      ["SÁNG", "CHIỀU"].forEach(session => {
        days.forEach(day => {
          mergedSchedule[session][day] =
            (mergedSchedule[session][day] || []).map(
              subj => gvbmSubjects.has(subj) ? "" : subj
            );
        });
      });

      Object.values(gvbmData).forEach(gvSchedule => {
        days.forEach(day => {
          const dayData = gvSchedule[day];
          if (!dayData) return;

          (dayData.morning || []).forEach((slot, idx) => {
            if (
              slot?.class === lopName &&
              slot.subject?.trim()
            ) {
              const fullName =
                vietTatMon[slot.subject] || slot.subject;

              mergedSchedule.SÁNG[day][idx] = fullName;
            }
          });

          (dayData.afternoon || []).forEach((slot, idx) => {
            if (
              slot?.class === lopName &&
              slot.subject?.trim()
            ) {
              const fullName =
                vietTatMon[slot.subject] || slot.subject;

              mergedSchedule.CHIỀU[day][idx] = fullName;
            }
          });
        });
      });

      return mergedSchedule;

    } catch (error) {
      console.error(
        `[Error] Lỗi merge GVBM cho lớp ${lopName}:`,
        error
      );

      return baseSchedule;
    }
  };

  /*const fetchScheduleForLop = async (lopName) => {
    if (!currentDocId || !lopName) return;

    try {
      setLoading(true);

      // Tải trực tiếp document TKB từ Firestore
      const gvcnDocRef = doc(db, "TKB_GVCN", currentDocId);
      const gvcnSnap = await getDoc(gvcnDocRef);

      let baseSchedule = null;

      if (gvcnSnap.exists()) {
        const data = gvcnSnap.data();
        baseSchedule = data[lopName] || null;
      }

      // Nếu chưa có dữ liệu lớp thì tạo TKB trống
      if (!baseSchedule) {
        baseSchedule = {
          SÁNG: days.reduce(
            (acc, day) => ({
              ...acc,
              [day]: Array(5).fill("")
            }),
            {}
          ),
          CHIỀU: days.reduce(
            (acc, day) => ({
              ...acc,
              [day]: Array(4).fill("")
            }),
            {}
          )
        };
      }

      // Ghép dữ liệu GVBM như logic hiện tại
      const finalSchedule = getGVBMFromContext(
        baseSchedule,
        lopName,
        currentDocId,
        tkbAllTeachers
      );

      setSchedule(finalSchedule);

      // Cập nhật Context để đồng bộ dữ liệu vừa tải
      setContextSchedule(prev => ({
        ...(prev || {}),
        [lopName]: baseSchedule
      }));

    } catch (error) {
      console.error(
        `Lỗi tải TKB lớp ${lopName}:`,
        error
      );
    } finally {
      setLoading(false);
    }
  };*/

  const fetchScheduleForLop = async (lopName) => {
    try {
      if (!currentDocId || !lopName) return;

      let baseSchedule = contextSchedule?.[lopName];

      if (!baseSchedule) {
        console.warn(
          `Không tìm thấy TKB GVCN của lớp "${lopName}" trong contextSchedule`
        );

        baseSchedule = {
          SÁNG: days.reduce(
            (acc, d) => ({ ...acc, [d]: Array(5).fill("") }),
            {}
          ),
          CHIỀU: days.reduce(
            (acc, d) => ({ ...acc, [d]: Array(4).fill("") }),
            {}
          )
        };
      }

      const finalSchedule = getGVBMFromContext(
        baseSchedule,
        lopName,
        currentDocId,
        tkbAllTeachers
      );

      setSchedule(finalSchedule);

    } catch (error) {
      console.error(
        `[Error] Lỗi khi fetch TKB lớp ${lopName}:`,
        error
      );

      const fallback = {
        SÁNG: days.reduce(
          (acc, d) => ({ ...acc, [d]: Array(5).fill("") }),
          {}
        ),
        CHIỀU: days.reduce(
          (acc, d) => ({ ...acc, [d]: Array(4).fill("") }),
          {}
        )
      };

      setSchedule(fallback);
    }
  };

  useEffect(() => {
    if (!lop) return;
    fetchScheduleForLop(lop);
  }, [lop, currentDocId]);

  const handleKhoiChange = (event) => {
    const newKhoi = event.target.value;
    setKhoi(newKhoi);
    setLop(khoiLopData[newKhoi][0]);
  };

  // Lưu theo cấu trúc render
  const saveTKB_GVCN = async () => {
    if (!currentDocId) return;

    setSaving(true);
    setProgress(0);

    try {
      const colRef = collection(db, "TKB_LOP_2025-2026");
      const colSnap = await getDocs(colRef);
      const allDocs = colSnap.docs;
      const totalDocs = allDocs.length;

      const gvcnDocRef = doc(db, "TKB_GVCN", currentDocId);
      const gvcnSnap = await getDoc(gvcnDocRef);
      const gvcnData = gvcnSnap.exists() ? gvcnSnap.data() : {};

      let progressCounter = 0;

      for (const docSnap of allDocs) {
        const lopName = docSnap.id;
        const oldData = docSnap.exists()
          ? docSnap.data()
          : { schedule: defaultSchedule };

        const mergedSchedule = { SÁNG: {}, CHIỀU: {} };

        ["SÁNG", "CHIỀU"].forEach(session => {
          const numPeriods = session === "SÁNG" ? 5 : 4;

          days.forEach(day => {
            const oldPeriods =
              oldData.schedule?.[session]?.[day] ||
              Array(numPeriods).fill(null);

            mergedSchedule[session][day] = [...oldPeriods];

            if (lopName === lop) {
              const newPeriods = schedule[session]?.[day] || [];

              newPeriods.forEach((val, idx) => {
                if (idx < numPeriods) {
                  mergedSchedule[session][day][idx] =
                    val !== "" ? val : null;
                }
              });
            }
          });
        });

        gvcnData[lopName] = mergedSchedule;

        progressCounter++;

        setProgress(
          Math.floor((progressCounter / totalDocs) * 100)
        );
      }

      await setDoc(gvcnDocRef, gvcnData, { merge: true });

      setProgress(100);

    } catch (error) {
      console.error("Lỗi khi lưu thời khóa biểu:", error);
      alert("Lưu thời khóa biểu thất bại. Xem console để biết chi tiết.");

    } finally {
      setSaving(false);
      setProgress(0);
    }
  };

  // Lưu theo cấu trúc render
  const saveTKB_GVCN1 = async () => {
    if (!lop || !currentDocId) return;

    setSaving(true);
    setProgress(0);

    try {
      const gvcnDocRef = doc(db, "TKB_GVCN", currentDocId);

      setProgress(10);

      const gvcnSnap = await getDoc(gvcnDocRef);
      const gvcnData = gvcnSnap.exists()
        ? gvcnSnap.data()
        : {};

      setProgress(30);

      const oldClassSchedule = gvcnData[lop] || {};

      const mergedSchedule = { SÁNG: {}, CHIỀU: {} };

      ["SÁNG", "CHIỀU"].forEach(session => {
        const numPeriods = session === "SÁNG" ? 5 : 4;

        days.forEach(day => {
          const oldPeriods =
            oldClassSchedule[session]?.[day] ||
            Array(numPeriods).fill(null);

          const newPeriods = schedule[session]?.[day] || [];
          const mergedPeriods = [...oldPeriods];

          newPeriods.forEach((val, idx) => {
            if (idx < numPeriods) {
              mergedPeriods[idx] = val !== "" ? val : null;
            }
          });

          mergedSchedule[session][day] = mergedPeriods;
        });
      });

      setProgress(60);

      gvcnData[lop] = mergedSchedule;

      await setDoc(gvcnDocRef, gvcnData, { merge: true });

      setProgress(100);

      scheduleContext[lop] = mergedSchedule;
      setSchedule(mergedSchedule);

      setContextSchedule(prev => ({
        ...prev,
        [lop]: mergedSchedule
      }));

    } catch (error) {
      console.error("Lỗi khi lưu thời khóa biểu:", error);
      alert("Lưu thời khóa biểu thất bại. Xem console để biết chi tiết.");

    } finally {
      setSaving(false);
      setProgress(0);
    }
  };

  useEffect(() => {
    if (
      setSaveHandler &&
      lop &&
      schedule &&
      Object.keys(schedule).length > 0 &&
      days &&
      days.length > 0
    ) {
      setSaveHandler(() => saveTKB_GVCN);
    }
  }, [setSaveHandler, lop, schedule, days]);

  // =========================================================
  // IMPORT EXCEL - TỪ VBA
  // =========================================================
  
  /*const handleImportExcel = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setLoading(true);
      setProgress(0);

      const { importedSchedules } = await parseTKB_GVCN_Excel(file, {
        onProgress: setProgress,
      });

      setContextSchedule?.((prev) => ({
        ...(prev || {}),
        ...importedSchedules,
      }));

      setAllSchedules?.((prev) => ({
        ...(prev || {}),
        ...importedSchedules,
      }));

      if (typeof lop !== "undefined" && importedSchedules[lop]) {
        setSchedule?.({
          SÁNG: { ...importedSchedules[lop].SÁNG },
          CHIỀU: { ...importedSchedules[lop].CHIỀU },
        });
      }

      setProgress(100);

      syncTKB_GVCNToFirestoreBackground({
        db,
        currentDocId,
        importedSchedules,
      });
    } catch {
    } finally {
      setLoading(false);
      e.target.value = "";
    }
  };*/

  //Import từ mẫu mới (Online)
  const handleImportExcel = async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;

  if (!currentDocId) {
    alert("Chưa chọn document để lưu!");
    return;
  }

  try {
    setImporting(true);
    setImportProgress(0);
    setImportClass("");

    const { newSchedules } = await importTKB_GVCN_ALL({
      file,
      db,
      currentDocId,
      existingSchedules: allSchedules,
      onProgress: ({ progress, lopName }) => {
        setImportProgress(progress);
        setImportClass(lopName);
      },
    });

    // Cập nhật dữ liệu toàn bộ các lớp
    setAllSchedules(newSchedules);
    setContextSchedule(newSchedules);

    // Cập nhật ngay thời khóa biểu của lớp đang chọn
    if (newSchedules?.[lop]) {
      const finalSchedule = getGVBMFromContext(
        newSchedules[lop],
        lop,
        currentDocId,
        tkbAllTeachers
      );

      setSchedule(finalSchedule);
    }

    setImportProgress(100);

    console.log("✅ Import TKB GVCN thành công:", newSchedules);
  } catch (err) {
    console.error("❌ Lỗi import Excel:", err);
    alert(
      err.message ||
        "Import thất bại. Xem console để biết chi tiết."
    );
  } finally {
    try {
      e.target.value = null;
    } catch {}

    setTimeout(() => {
      setImporting(false);
      setImportProgress(0);
      setImportClass("");
    }, 1000);
  }
};

  const getTotalSelectedPeriods = () => {
  let total = 0;

  ["SÁNG", "CHIỀU"].forEach((session) => {
    days.forEach((day) => {
      const row = schedule[session]?.[day] || [];

      row.forEach((val) => {
        const rawSubject =
          typeof val === "object" && val !== null
            ? val.subject || ""
            : val;

        const subject = normalizeSubjectDisplay(rawSubject);

        if (subject && danhSachMonHoc.includes(subject)) {
          total++;
        }
      });
    });
  });

  return total;
};

  // Hàm render 1 ô trong TKB
  const renderCell = (session, day, idx) => {
    let cellData = schedule[session]?.[day]?.[idx] ?? "";

    const rawSubject =
      typeof cellData === "object" && cellData !== null
        ? cellData.subject || ""
        : cellData;

    const currentSubject = normalizeSubjectDisplay(rawSubject);

    if (
      danhSachMonHoc.includes(currentSubject) ||
      currentSubject === ""
    ) {
      return (
        <Select
          size="small"
          value={currentSubject}
          onChange={(e) =>
            handleChange(session, day, idx, e.target.value)
          }
          sx={{
            width: "100%",
            "& .MuiSelect-icon": { display: "none" },
            "&:hover .MuiSelect-icon, &:focus .MuiSelect-icon": {
              display: "block",
              color: "black",
            },
          }}
        >
          <MenuItem value="">---</MenuItem>

          {danhSachMonHoc.map((mon, i) => (
            <MenuItem key={i} value={mon}>
              {mon}
            </MenuItem>
          ))}
        </Select>
      );
    }

    return (
      <Box
        sx={{
          width: "100%",
          boxSizing: "border-box",
          height: "40px",
          border: "1px solid rgba(0, 0, 0, 0.23)",
          borderRadius: "4px",
          padding: "6px",
          fontSize: "0.875rem",
          textAlign: "center",
          lineHeight: "24px",
          bgcolor: "#f9f9f9",
        }}
      >
        {currentSubject}
      </Box>
    );
  };

  const gvChuNhiem =
    rows.find(row => row.lop.trim() === lop.trim())?.hoTen || "";

  // Hàm render bảng TKB cho 1 buổi
  const renderScheduleTable = (session) => {
    const cellWidthTiet = 60;
    const cellWidthDay = 140;

    return (
      <Box sx={{ mt: 2, mb: 3 }}>
        <Typography
          variant="subtitle1"
          sx={{
            fontWeight: "bold",
            mb: 2,
          }}
        >
          {session}
        </Typography>

        {importing && session === "SÁNG" && (
          <Box
            sx={{
              display: "flex",
              justifyContent: "center",
              mt: -5,
              mb: 1
            }}
          >
            <Box sx={{ width: 260, textAlign: "center" }}>
              <LinearProgress
                variant="determinate"
                value={importProgress}
                sx={{
                  mb: 0.5,
                  height: 3,
                  borderRadius: 1
                }}
              />

              <Typography
                variant="caption"
                color="text.secondary"
              >
                Đang cập nhật TKB... {importProgress}%
                {importClass && `(Lớp ${importClass})`}
              </Typography>
            </Box>
          </Box>
        )}

        <TableContainer component={Paper}>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ height: 36 }}>
                <TableCell
                  align="center"
                  sx={{
                    fontWeight: "bold",
                    padding: "4px",
                    bgcolor: "#1976d2",
                    color: "#fff",
                    width: cellWidthTiet,
                  }}
                >
                  Tiết
                </TableCell>

                {days.map(day => (
                  <TableCell
                    key={day}
                    align="center"
                    sx={{
                      fontWeight: "bold",
                      padding: "4px",
                      bgcolor: "#1976d2",
                      color: "#fff",
                      width: cellWidthDay,
                    }}
                  >
                    {day}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>

            <TableBody>
              {periodsBySession[session].map((period, idx) => (
                <TableRow key={period} sx={{ height: 36 }}>
                  <TableCell
                    align="center"
                    sx={{
                      padding: "4px",
                      width: cellWidthTiet,
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    {period}
                  </TableCell>

                  {days.map(day => (
                    <TableCell
                      key={day}
                      align="center"
                      sx={{
                        padding: "4px",
                        width: cellWidthDay,
                        minWidth: cellWidthDay,
                        maxWidth: cellWidthDay,
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {renderCell(session, day, idx)}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Box>
    );
  };

  if (loading) {
    return (
      <Box
        sx={{
          display: "flex",
          justifyContent: "center",
          mt: 4
        }}
      >
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box
      sx={{
        px: { xs: 1, sm: 3 },
        py: 4,
        bgcolor: "#e3f2fd",
        minHeight: "100vh"
      }}
    >
      <Paper
        elevation={4}
        sx={{
          maxWidth: 800,
          mx: "auto",
          p: 3,
          borderRadius: 3,
          position: "relative"
        }}
      >
        {/* Nút Import Excel */}
        <input
          type="file"
          accept=".xlsx"
          id="import-excel-input"
          style={{ display: "none" }}
          onChange={handleImportExcel}
        />

        {/* Nút Import Excel */}
        <Tooltip title="Nhập TKB GVCN từ Excel">
          <IconButton
            color="primary"
            component="label"
            disabled={importing}
            sx={{
              position: "absolute",
              top: 8,
              left: 8,
              bgcolor: "#1976d2",
              color: "#fff",
              "&:hover": {
                bgcolor: "#115293",
              },
            }}
            size="small"
          >
            <UploadFileIcon />

            <input
              type="file"
              hidden
              accept=".xlsx,.xls"
              onChange={handleImportExcel}
            />
          </IconButton>
        </Tooltip>

        <Typography
          variant="h5"
          align="center"
          fontWeight="bold"
          color="primary"
          gutterBottom
          sx={{
            mt: 1,
            mb: 4
          }}
        >
          XẾP THỜI KHÓA BIỂU GVCN
        </Typography>

        <Grid
          container
          sx={{
            mt: 4,
            mb: 4,
            flexDirection: { xs: "row", sm: "row" },
            alignItems: { xs: "center", sm: "center" },
            gap: 2,
          }}
        >
          <Grid
            item
            sx={{
              width: { xs: "47%", sm: "auto" }
            }}
          >
            <TextField
              select
              label="Khối lớp"
              value={khoi}
              size="small"
              onChange={handleKhoiChange}
              sx={{ width: "100%" }}
            >
              {Object.keys(khoiLopData).map(k => (
                <MenuItem key={k} value={k}>
                  Khối {k}
                </MenuItem>
              ))}
            </TextField>
          </Grid>

          <Grid
            item
            sx={{
              width: { xs: "47%", sm: "auto" }
            }}
          >
            <TextField
              select
              label="Lớp"
              value={lop}
              size="small"
              onChange={e => setLop(e.target.value)}
              sx={{ width: "100%" }}
            >
              {khoiLopData[khoi].map(l => (
                <MenuItem key={l} value={l}>
                  {l}
                </MenuItem>
              ))}
            </TextField>
          </Grid>

          <Grid
            item
            sx={{
              width: { xs: "100%", sm: 250 },
              mt: { xs: 1, sm: 0 },
            }}
          >
            <TextField
              label="GV chủ nhiệm"
              value={gvChuNhiem}
              size="small"
              InputProps={{ readOnly: true }}
              sx={{
                width: "100%",
                textAlign: "center",
              }}
            />
          </Grid>

          {/* Tổng số tiết GVCN */}
          <Grid
            item
            sx={{
              ml: "auto",
              mt: { xs: 1, sm: 0 },
              textAlign: "right",
            }}
          >
            <Typography
              variant="subtitle1"
              sx={{
                color: "#000",
                whiteSpace: "nowrap",
                fontWeight: "bold",
              }}
            >
              Tổng số tiết GVCN:{" "}
              <Box component="span" sx={{ fontWeight: "bold", color: "red" }}>
                {getTotalSelectedPeriods()}
              </Box>
            </Typography>
          </Grid>
        </Grid>

        {renderScheduleTable("SÁNG")}
        {renderScheduleTable("CHIỀU")}

        {/* Thanh tiến trình lưu */}
        {saving && (
          <Box
            sx={{
              display: "flex",
              justifyContent: "center",
              mt: 2
            }}
          >
            <Box sx={{ width: 200, textAlign: "center" }}>
              <LinearProgress
                variant="determinate"
                value={progress}
                sx={{
                  mb: 0,
                  height: 3,
                  borderRadius: 1
                }}
              />

              <Typography
                variant="caption"
                color="text.secondary"
              >
                Đang lưu... {progress}%
              </Typography>
            </Box>
          </Box>
        )}
      </Paper>
    </Box>
  );
}
