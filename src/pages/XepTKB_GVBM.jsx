import React, { useState, useEffect, useCallback } from "react";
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
  LinearProgress,
  Card,
  IconButton, 
  Tooltip,
  ListSubheader,
} from "@mui/material";
import { collection, getDocs } from "firebase/firestore";
import { db } from "../firebase";
import { useGVBM } from "../contexts/ContextGVBM";

import { doc, getDoc, setDoc, writeBatch } from "firebase/firestore";
import SaveIcon from "@mui/icons-material/Save";
import CheckIcon from "@mui/icons-material/Check";
import UploadFileIcon from "@mui/icons-material/UploadFile";

import { useSchedule } from "../contexts/ScheduleContext";
import { useOpenFile } from "../contexts/OpenFileContext";
import { useGVCN } from "../contexts/ContextGVCN";
import { saveTKB_GVBM } from "../utils/saveTKB_GVBM";
import { saveAsTKB_GVBM } from "../utils/saveAsTKB_GVBM";

import {
  buildImportedTKBState,
  normalizeSubjectName,
} from "../utils/importTKB_GVBM"; 

const days = ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6"];
const periodsBySession = {
  SÁNG: [1, 2, 3, 4, 5],
  CHIỀU: [1, 2, 3, 4],
};

const defaultSchedule = {
  SÁNG: { "Thứ 2": ["", "", "", "", ""], "Thứ 3": ["", "", "", "", ""], "Thứ 4": ["", "", "", "", ""], "Thứ 5": ["", "", "", "", ""], "Thứ 6": ["", "", "", "", ""] },
  CHIỀU: { "Thứ 2": ["", "", "", "", ""], "Thứ 3": ["", "", "", "", ""], "Thứ 4": ["", "", "", "", ""], "Thứ 5": ["", "", "", "", ""], "Thứ 6": ["", "", "", "", ""] },
};

const convertHoTenToId = (hoTen) => {
    return hoTen
      .normalize("NFD") // tách dấu tiếng Việt
      .replace(/[\u0300-\u036f]/g, "") // xóa dấu
      .toLowerCase()
      .replace(/\s+/g, "_"); // thay khoảng trắng bằng _
  };
const noop = () => {};

export default function XepTKB_GVBM({
  user,
  setSaveHandler,
  setSaveAsHandler,
  saving,
  progress,
  setSaving,
  setProgress,
}) {
  const isAdmin = user?.role === "admin";
  const { contextRows, setContextRows } = useGVBM();
  const {
    tkbAllTeachers,
    currentDocId,
    selectedFileId,
    setTkbAllTeachers,
    setSelectedFileId,
  } = useSchedule();
  const setCurrentDocId = setSelectedFileId || noop;
  
  const [rows, setRows] = useState([]);
  const [monOptions, setMonOptions] = useState([]);
  const [selectedGV, setSelectedGV] = useState("");
  const [selectedMon, setSelectedMon] = useState("");
  const [schedule, setSchedule] = useState(defaultSchedule);
  const [loading, setLoading] = useState(false);
  const [lopOptions, setLopOptions] = useState([]);

  const [checking, setChecking] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [updateDone, setUpdateDone] = useState(false);
  const [inlineConflicts, setInlineConflicts] = useState([]);
  const [lopCache, setLopCache] = useState({});
  const { openFileName, setOpenFileName } = useOpenFile();
  const { contextSchedule, setContextSchedule } = useGVCN();
  const [newDocId, setNewDocId] = useState("");
  const [changedCells, setChangedCells] = useState([]);
  const [localDocId, setLocalDocId] = useState(currentDocId || "");
  
  
  // Hàm fetch dữ liệu từ Firestore nếu context chưa có
  const fetchGVList = async () => {
    setLoading(true);
    try {
        if (contextRows && contextRows.length > 0) {
        setRows(contextRows);

        const firstGV = (() => {
          // kết hợp 2 nguồn dữ liệu
          const combined = contextRows.length > 0 ? contextRows : gvbmData;

          if (!combined || combined.length === 0) return null;

          // sort theo tên cuối tiếng Việt
          const sorted = [...combined].sort((a, b) => {
            const getLastName = (fullName) => {
              const parts = fullName.trim().split(" ");
              return parts[parts.length - 1].toLowerCase();
            };
            return getLastName(a.hoTen).localeCompare(getLastName(b.hoTen), "vi"); // 'vi' để sort tiếng Việt đúng
          });

          return sorted[0];
        })();

        if (firstGV) {
          setSelectedGV(firstGV.hoTen);

          // ngay lập tức cập nhật schedule
          const initialSchedule = getGVSchedule(firstGV.hoTen, currentDocId, tkbAllTeachers);
          setSchedule(initialSchedule);

          // lấy phân công lớp
          fetchPhanCongLop(firstGV.hoTen);
        }

        const allMon = contextRows.flatMap(item => item.monHoc || []);
        setMonOptions(Array.from(new Set(allMon)));

        setLoading(false);
        return;
        }

        const gvbmSnapshot = await getDocs(collection(db, "GVBM_2025-2026"));
        const gvbmData = gvbmSnapshot.docs.map((docSnap, index) => {
        const { hoTen, monDay } = docSnap.data();
        return {
            stt: index + 1,
            hoTen,
            monHoc: monDay || [],
            monDay: monDay || [],
        };
        });

        gvbmData.sort((a, b) => {
        const getLastName = (fullName) =>
            fullName.trim().split(" ").slice(-1)[0].toLowerCase();
        return getLastName(a.hoTen).localeCompare(getLastName(b.hoTen));
        });

        setRows(gvbmData);
        setContextRows(gvbmData);

        const firstGV = gvbmData[0];
        if (firstGV) setSelectedGV(firstGV.hoTen);

        const allMon = gvbmData.flatMap(item => item.monHoc);
        setMonOptions(Array.from(new Set(allMon)));

    } catch (err) {
        console.error("❌ Lỗi khi tải dữ liệu:", err);
    }

    setLoading(false);
  };

  const normalizeName = (name) =>
    name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/\s+/g, "_");

  // lấy TKB từ context, thay cho getDoc
  const getGVSchedule = (hoTen, selectedFileId, tkbAllTeachers) => {
    const checkFileName = selectedFileId; // biến tạm chỉ để log
    //console.log("📁 Tên file đang mở:", checkFileName);

    if (!hoTen || !selectedFileId || !tkbAllTeachers) {
      console.warn("⚠️ Thiếu dữ liệu đầu vào:", { hoTen, selectedFileId, tkbAllTeachers });
      return JSON.parse(JSON.stringify(defaultSchedule));
    }

    const key = normalizeName(hoTen);
    //console.log("🔑 Normalized key:", key);

    const raw = tkbAllTeachers[selectedFileId]?.[key];
    //console.log("📂 Raw TKB từ context:", raw);

    if (!raw) {
      console.warn(`⚠️ Không tìm thấy TKB trong context cho GV: ${hoTen}`);
      return JSON.parse(JSON.stringify(defaultSchedule));
    }

    const fixed = { SÁNG: {}, CHIỀU: {} };
    Object.keys(raw).forEach(day => {
      fixed.SÁNG[day] = Array.isArray(raw[day]?.morning) ? raw[day].morning : [];
      fixed.CHIỀU[day] = Array.isArray(raw[day]?.afternoon) ? raw[day].afternoon : [];
    });

    days.forEach(day => {
      if (!fixed.SÁNG[day]) fixed.SÁNG[day] = [];
      if (!fixed.CHIỀU[day]) fixed.CHIỀU[day] = [];
    });

    //console.log("✅ Fixed schedule:", fixed);
    return fixed;
  };

  // Cập nhật schedule cho giáo viên trong contextRows
  const updateScheduleInContext = (gvName, newSchedule) => {
    setContextRows(prev => {
      return prev.map(gv => 
        gv.hoTen === gvName ? { ...gv, tkb: newSchedule } : gv
      );
    });
  };

  useEffect(() => {
    fetchGVList();
  }, []);

  // Khi GV thay đổi, cập nhật môn học

  useEffect(() => {
    if (!selectedGV || !currentDocId || !tkbAllTeachers) return;

    const scheduleGVBM = getGVSchedule(selectedGV, currentDocId, tkbAllTeachers);
    setSchedule(scheduleGVBM);

    const gv = rows.find(row => row.hoTen === selectedGV);
    setSelectedMon(gv ? (gv.monHoc || []).join(", ") : "");
  }, [selectedGV, rows, tkbAllTeachers, currentDocId]);

  

  const getVietTatMon = (mon, vietTatMon = {}) => {
    const key = String(mon || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();

    if (key === "am nhac") return "AN";

    return vietTatMon[mon] || "";
  };

  const fetchPhanCongLop = async (hoTen) => {
    try {
      const docId = convertHoTenToId(hoTen);
      const snapshot = await getDoc(
        doc(db, "PHANCONG_2025-2026", docId)
      );

      const data = snapshot.data();

      if (!data || !data.phanCong) {
        setLopOptions([]);
        return;
      }

      const monHoc = data.monDay || [];

      setSelectedMon(monHoc.join(", "));

      // Tạo viết tắt chuẩn từ tên môn, không sử dụng mã cũ trong Firestore
      const getVietTatMonMoi = (mon) => {
        const key = String(mon || "")
          .normalize("NFC")
          .trim()
          .toLowerCase();

        const mapping = {
          "công nghệ": "CN",
          "âm nhạc": "AN",
          "mĩ thuật": "MT",
          "mỹ thuật": "MT",
          "đạo đức": "ĐĐ",
          "thể dục": "TD",
          "tin học": "",
          "tnxh": "TNXH",
          "hđtn": "HĐTN"
        };

        return mapping[key] ?? String(mon || "").trim().toUpperCase();
      };

      let allLop = [];

      if (monHoc.length > 1) {
        // GV dạy nhiều môn: lấy lớp theo từng môn
        allLop = monHoc.flatMap(mon => {
          const dsLop = data.phanCong[mon] || [];
          const vietTat = getVietTatMonMoi(mon);

          return dsLop.map(lop => {
            const tenLop = String(lop).trim();

            // Tin học không thêm hậu tố
            return vietTat
              ? `${tenLop} (${vietTat})`
              : tenLop;
          });
        });
      } else {
        // GV chỉ dạy một môn: giữ nguyên tên lớp
        const onlyMon = monHoc[0];
        allLop = data.phanCong[onlyMon] || [];
      }

      const uniqueLop = Array.from(new Set(allLop));

      setLopOptions(uniqueLop);

    } catch (err) {
      console.error("Lỗi khi lấy phân công lớp:", err);
      setLopOptions([]);
    }
  };

  const tinhTongTiet = () => {
    if (!schedule) return 0;

    let total = 0;

    ["SÁNG", "CHIỀU"].forEach(session => {
      const buoi = schedule[session];
      if (!buoi) return;

      days.forEach(day => {
        const tietArr = buoi[day];
        if (Array.isArray(tietArr)) {
          total += tietArr.filter(t => String(t || "").trim() !== "").length;
        }
      });
    });

    return total;
  };

  // Nhận prop setSaving, setProgress từ App.jsx (nếu có)
const handleSaveTKB_GVBM = useCallback(() => {
  return saveTKB_GVBM({
    db,
    currentDocId,
    selectedGV,
    rows,
    days,
    periodsBySession,
    schedule,
    contextSchedule,
    convertHoTenToId,
    setSaving,
    setProgress,
    setTkbAllTeachers,
    setContextSchedule,
  });
}, [
  currentDocId,
  selectedGV,
  rows,
  schedule,
  contextSchedule,
  setSaving,
  setProgress,
  setTkbAllTeachers,
  setContextSchedule,
]);

const handleSaveAsTKB_GVBM = useCallback(
  (newDocId) => {
    return saveAsTKB_GVBM(newDocId, {
      db,
      currentDocId,
      tkbAllTeachers,
      contextSchedule,
      setSaving,
      setProgress,
      setCurrentDocId,
      setLocalDocId,
      setOpenFileName,
      setTkbAllTeachers,
      setChangedCells,
    });
  },
  [
    currentDocId,
    tkbAllTeachers,
    contextSchedule,
    setSaving,
    setProgress,
    setCurrentDocId,
    setOpenFileName,
    setTkbAllTeachers,
  ]
);

  // 3. Đăng ký handler lên App.jsx
  useEffect(() => {
    if (setSaveHandler) {
      setSaveHandler(() => handleSaveTKB_GVBM);
    }
  }, [setSaveHandler, handleSaveTKB_GVBM]);

  useEffect(() => {
    if (setSaveAsHandler) {
      setSaveAsHandler(() => handleSaveAsTKB_GVBM);
    }
  }, [setSaveAsHandler, handleSaveAsTKB_GVBM]);

  function tachLop(value) {
    if (!value) return null;
    const m = value.match(/^([^( -]+)/);
    return m ? m[1].trim() : value.trim();
  }

  // Hàm kiểm tra GV có dạy block ≥ 2 tiết liên tiếp trong lớp đó
  function laBlockLienTiep(buoi, ngay, lop, gv, scheduleMap) {
    const tietKeys = Object.keys(scheduleMap[buoi][ngay]).map(Number).sort((a,b)=>a-b);
    for (let i = 0; i < tietKeys.length - 1; i++) {
      const t1 = tietKeys[i], t2 = tietKeys[i+1];
      const arr1 = scheduleMap[buoi][ngay][t1] || [];
      const arr2 = scheduleMap[buoi][ngay][t2] || [];
      const d1 = arr1.some(a => a.gv === gv && tachLop(a.value) === lop);
      const d2 = arr2.some(a => a.gv === gv && tachLop(a.value) === lop);
      if (d1 && d2) return true; // có block ≥ 2 tiết
    }
    return false;
  }

  // Hàm đề xuất tiết trống cho GV và lớp (có chấm điểm & giữ chỗ)
  function deXuatChoTrong(gv, lop, scheduleMap) {
    const BUOIS = ["SÁNG", "CHIỀU"];
    const NGAYS  = ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6"];

    const maxTiet = (buoi) => (buoi.toUpperCase() === "SÁNG" ? 4 : 3);
    const getArr = (buoi, ngay, tiet) =>
      (scheduleMap[buoi] && scheduleMap[buoi][ngay] && scheduleMap[buoi][ngay][tiet]) || [];

    const slotsGV = [];
    for (const buoi of BUOIS) {
      for (const ngay of NGAYS) {
        for (let tiet = 0; tiet < maxTiet(buoi); tiet++) {
          const arr = getArr(buoi, ngay, tiet);
          if (arr.some(a => a.gv === gv)) {
            slotsGV.push({ buoi, ngay, tiet });
          }
        }
      }
    }

    const buoiUuTien = slotsGV[0]?.buoi || null;
    const ngayUuTien = slotsGV[0]?.ngay || null;

    function slotHopLe(buoi, ngay, tiet) {
      if (buoi === "SÁNG" && ngay === "Thứ 2" && tiet === 0) return false;
      const arr = getArr(buoi, ngay, tiet);
      const hasGV    = arr.some(a => a.gv === gv);
      const hasClass = arr.some(a => tachLop(a.value) === lop);
      return !hasGV && !hasClass;
    }

    function scoreSlot(buoi, ngay, tiet) {
      let score = 0;
      if (buoiUuTien && buoi === buoiUuTien) score += 3;
      if (ngayUuTien && ngay === ngayUuTien) score += 2;

      const sameDaySameBuoi = slotsGV.filter(s => s.buoi === buoi && s.ngay === ngay);
      if (sameDaySameBuoi.length) {
        const minDist = Math.min(...sameDaySameBuoi.map(s => Math.abs(s.tiet - tiet)));
        if (minDist === 1) score += 2;
        else if (minDist === 2) score += 1;
      }
      return score;
    }

    const candidates = [];
    for (const buoi of BUOIS) {
      for (const ngay of NGAYS) {
        for (let tiet = 0; tiet < maxTiet(buoi); tiet++) {
          if (slotHopLe(buoi, ngay, tiet)) {
            candidates.push({ buoi, ngay, tiet, score: scoreSlot(buoi, ngay, tiet) });
          }
        }
      }
    }

    if (candidates.length === 0) return "❌ Không còn slot trống phù hợp";

    candidates.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (a.buoi !== b.buoi) return a.buoi === "SÁNG" ? -1 : 1;
      if (a.ngay !== b.ngay) return NGAYS.indexOf(a.ngay) - NGAYS.indexOf(b.ngay);
      return a.tiet - b.tiet;
    });

    const chosen = candidates[0];

    // ✅ Bỏ giữ chỗ trong scheduleMap, chỉ trả kết quả
    return `${chosen.buoi} ${chosen.ngay} tiết ${chosen.tiet + 1}`;
  }

  // 1. Thêm state để lưu conflicts
  const [conflicts, setConflicts] = useState([]); 
  const [showConflicts, setShowConflicts] = useState(false); // điều khiển hiển thị card

  function parseUpdateSuggestions(conflictStr) {
    const lines = conflictStr.split("\n");
    const classMatch = conflictStr.match(/Lớp (\S+)/); // lấy tên lớp từ dòng đầu
    const lop = classMatch ? classMatch[1] : null;

    const suggestions = [];
    lines.forEach(line => {
      const match = line.match(/- (.+):\s*👉\s*(.+)/);
      if (match && lop) {
        const gv = match[1].trim();
        const target = match[2].trim();
        const targetMatch = target.match(/(SÁNG|CHIỀU)\s+(Thứ \d)\s+tiết (\d+)/);
        if (targetMatch) {
          suggestions.push({
            gv,
            lop,  // ghi lớp chứ không phải GV
            to: {
              session: targetMatch[1],
              day: targetMatch[2],
              period: parseInt(targetMatch[3]) - 1
            }
          });
        }
      }
    });

    return suggestions;
  }

  function applyConflictUpdates(schedule, conflicts) {
    const newSchedule = JSON.parse(JSON.stringify(schedule));

    conflicts.forEach(conflict => {
      const suggestions = parseUpdateSuggestions(conflict); // { gv, lop, to }

      suggestions.forEach(({ gv, lop, to }) => {
        let oldValue = lop;
        let fromPos = null;

        // 1. Tìm vị trí slot cũ và lấy giá trị đầy đủ
        for (const session of ["SÁNG", "CHIỀU"]) {
          for (const day of days) {
            if (Array.isArray(newSchedule[session][day])) {
              for (let i = 0; i < newSchedule[session][day].length; i++) {
                const slot = newSchedule[session][day][i];
                if (typeof slot === "string" && slot.includes(lop)) {
                  oldValue = slot;
                  fromPos = { session, day, period: i };
                  break;
                }
              }
            }
            if (fromPos) break;
          }
          if (fromPos) break;
        }

        // 2. Xóa slot cũ nếu tìm thấy
        if (fromPos) {
          newSchedule[fromPos.session][fromPos.day][fromPos.period] = "";
        }

        // 3. Khởi tạo slot mới nếu chưa có
        if (!Array.isArray(newSchedule[to.session][to.day])) {
          newSchedule[to.session][to.day] = Array(periodsBySession[to.session].length).fill("");
        }

        // 4. Ghi giá trị đầy đủ vào slot mới
        newSchedule[to.session][to.day][to.period] = oldValue || "";
      });
    });

    // 5. Làm sạch toàn bộ lịch
    ["SÁNG", "CHIỀU"].forEach(session => {
      days.forEach(day => {
        if (!Array.isArray(newSchedule[session][day])) {
          newSchedule[session][day] = Array(periodsBySession[session].length).fill("");
        }
        newSchedule[session][day] = newSchedule[session][day].map(slot => slot || "");
      });
    });

    return newSchedule;
  }

  const handleUpdateConflicts = async () => {
    if (!window.confirm("⚠️ Bạn có chắc chắn muốn áp dụng các đề xuất trên vào TKB?")) {
      //console.log("Người dùng hủy cập nhật");
      return;
    }

    try {
      setUpdating(true);   // bắt đầu cập nhật
      setProgress(0);      // reset tiến trình

      // 1️⃣ Ghi Firestore cho từng GV trong conflicts
      for (let cIndex = 0; cIndex < conflicts.length; cIndex++) {
        const conflict = conflicts[cIndex];
        const suggestions = parseUpdateSuggestions(conflict);

        for (let sIndex = 0; sIndex < suggestions.length; sIndex++) {
          const { gv, lop, to } = suggestions[sIndex];
          if (!gv || !lop || !to || !to.session || !to.day || typeof to.period !== "number") continue;

          const docIdGV = convertHoTenToId(gv);
          const gvRef = doc(db, "TKB_GVBM_2025-2026", docIdGV);
          const gvSnap = await getDoc(gvRef);

          const gvData = gvSnap.exists()
            ? gvSnap.data()
            : { schedule: JSON.parse(JSON.stringify(defaultSchedule)), hoTen: gv };

          if (!gvData.schedule[to.session]) gvData.schedule[to.session] = {};
          if (!Array.isArray(gvData.schedule[to.session][to.day])) {
            gvData.schedule[to.session][to.day] = Array(periodsBySession[to.session].length).fill("");
          }

          let oldValue = lop;
          let fromPos = null;
          for (const session of ["SÁNG", "CHIỀU"]) {
            for (const day of days) {
              const arr = gvData.schedule[session]?.[day];
              if (Array.isArray(arr)) {
                for (let i = 0; i < arr.length; i++) {
                  if (arr[i]?.includes(lop)) {
                    oldValue = arr[i];
                    fromPos = { session, day, period: i };
                    break;
                  }
                }
              }
              if (fromPos) break;
            }
            if (fromPos) break;
          }

          gvData.schedule[to.session][to.day][to.period] = oldValue || "";
          if (fromPos) {
            gvData.schedule[fromPos.session][fromPos.day][fromPos.period] = "";
          }

          const totalTiet = Object.values(gvData.schedule).reduce((sumBuoi, buoiObj) => {
            return sumBuoi + Object.values(buoiObj).reduce((sumDay, dayArr) => {
              return sumDay + dayArr.filter(s => s && s.trim() !== "").length;
            }, 0);
          }, 0);

          await setDoc(gvRef, {
            hoTen: gvData.hoTen,
            schedule: gvData.schedule,
            tongTiet: totalTiet
          }, { merge: true });

          // cập nhật tiến trình theo từng suggestion
          const progressValue = Math.round(((cIndex + sIndex / suggestions.length) / conflicts.length) * 50);
          setProgress(progressValue);
          await new Promise(res => setTimeout(res, 10)); // delay nhẹ để UI update
        }
      }

      // 2️⃣ Reload toàn bộ TKB từ Firestore
      setContextRows([]);
      const gvbmSnapshot = await getDocs(collection(db, "GVBM_2025-2026"));
      const gvbmData = gvbmSnapshot.docs.map(docSnap => {
        const { hoTen, monDay } = docSnap.data();
        return { hoTen, monHoc: monDay || [], monDay: monDay || [] };
      });

      const normalizeName = name =>
        name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, "_");

      const mergedData = await Promise.all(
        gvbmData.map(async (item, index) => {
          const docId = normalizeName(item.hoTen);
          const tkbDoc = await getDoc(doc(db, "TKB_GVBM_2025-2026", docId));
          const tkbData = tkbDoc.exists() ? tkbDoc.data().schedule || [] : [];
          setProgress(50 + Math.round(((index + 1) / gvbmData.length) * 50)); // tiến trình 50-100%
          await new Promise(res => setTimeout(res, 10)); // delay nhẹ
          return { ...item, stt: index + 1, tkb: tkbData };
        })
      );

      mergedData.sort((a, b) => {
        const monA = Array.isArray(a.monDay) ? a.monDay[0] : a.monDay;
        const monB = Array.isArray(b.monDay) ? b.monDay[0] : b.monDay;
        return monA.localeCompare(monB, "vi", { sensitivity: "base" });
      });

      setContextRows(mergedData);

      const currentGV = mergedData.find(gv => gv.hoTen === selectedGV);
      if (currentGV) setSchedule(currentGV.tkb);

      setProgress(100); // đảm bảo tiến trình full
      setUpdateDone(true);
      //alert("✅ Đã áp dụng các đề xuất xung đột lên Firestore và đồng bộ TKB!");
    } catch (err) {
      console.error("❌ Lỗi khi ghi Firestore:", err);
      alert("❌ Có lỗi khi ghi Firestore. Xem console để kiểm tra chi tiết.");
    } finally {
      setUpdating(false); // tắt trạng thái cập nhật
    }
  };


  const handleCheckSchedule_Dexuat = async () => {
    if (!currentDocId) {
      alert("Vui lòng chọn thời khóa biểu!");
      return;
    }

    try {
      // 1. Lấy thời khóa biểu trực tiếp từ Firestore
      const scheduleRef = doc(db, "TKB_GVBM", currentDocId);
      const scheduleSnap = await getDoc(scheduleRef);

      if (!scheduleSnap.exists()) {
        alert("Không tìm thấy thời khóa biểu!");
        return;
      }

      const documentData = scheduleSnap.data();
      const tkb = documentData?.tkb || {};

      // 2. Lấy danh sách giáo viên được phân công
      const phanCongSnapshot = await getDocs(
        collection(db, "PHANCONG_2025-2026")
      );

      const allowedTeacherIds = new Set(
        phanCongSnapshot.docs
          .filter((item) => {
            const data = item.data();

            return (
              data &&
              data.phanCong &&
              typeof data.phanCong === "object" &&
              Object.keys(data.phanCong).length > 0
            );
          })
          .map((item) => item.id)
      );

      // 3. Khởi tạo dữ liệu
      const scheduleMap = {};
      const errorsMap = {};

      // 4. Duyệt lịch giáo viên
      for (const gvId of Object.keys(tkb)) {

        // Chỉ kiểm tra giáo viên có phân công
        if (!allowedTeacherIds.has(gvId)) continue;

        const gvData = tkb[gvId];

        if (!gvData || typeof gvData !== "object") continue;

        const gvName =
          gvData.hoTen || formatGVName(gvId);

        for (const day of Object.keys(gvData)) {
          if (!day.startsWith("Thứ")) continue;

          for (const session of ["morning", "afternoon"]) {
            const periods = gvData[day]?.[session];

            if (!Array.isArray(periods)) continue;

            periods.forEach((tiet) => {
              if (!tiet || typeof tiet !== "object" || !tiet.class) {
                return;
              }

              const lop = String(tiet.class).trim();
              const mon = String(tiet.subject || "?").trim();
              const periodNumber = Number(tiet.period);

              if (
                !lop ||
                !Number.isInteger(periodNumber) ||
                periodNumber <= 0
              ) {
                return;
              }

              // Dùng số tiết thực tế trong Firestore
              const periodIndex = periodNumber - 1;

              const key = `${day}|${session}|${periodNumber}|${lop}`;

              if (!errorsMap[key]) {
                errorsMap[key] = [];
              }

              errorsMap[key].push({
                gvId,
                gvName,
                subject: mon,
              });

              // Build scheduleMap để dùng cho đề xuất
              if (!scheduleMap[session]) {
                scheduleMap[session] = {};
              }

              if (!scheduleMap[session][day]) {
                scheduleMap[session][day] = {};
              }

              if (!scheduleMap[session][day][periodIndex]) {
                scheduleMap[session][day][periodIndex] = [];
              }

              scheduleMap[session][day][periodIndex].push({
                gv: gvName,
                value: `${lop} ${mon}`,
              });
            });
          }
        }
      }

      // 5. Tổng hợp trùng tiết và đề xuất
      const errorMessages = [];

      for (const key in errorsMap) {
        const arr = errorsMap[key];

        if (arr.length <= 1) continue;

        const [day, session, periodNumber, lop] = key.split("|");

        const sessionLabel =
          session === "morning" ? "sáng" : "chiều";

        const gvTrung = arr.map((a) => a.gvName);

        // Tìm giáo viên có tiết liền kề cần giữ nguyên
        const gvCoBlock = gvTrung.find((gvName) =>
          laBlockLienTiep(
            session,
            day,
            lop,
            gvName,
            scheduleMap
          )
        );

        let gvGiuNguyen;
        let gvCanChuyen;

        if (gvCoBlock) {
          gvGiuNguyen = gvCoBlock;
          gvCanChuyen = gvTrung.filter(
            (gv) => gv !== gvCoBlock
          );
        } else {
          gvGiuNguyen = gvTrung[0];
          gvCanChuyen = gvTrung.slice(1);
        }

        let msg =
          `⚠️ Lớp ${lop} (${sessionLabel} ${day}, tiết ${periodNumber}) có ${arr.length} GV cùng dạy: ${gvTrung.join(", ")}\n`;

        msg += `* Đề xuất\n`;
        msg += `- ${gvGiuNguyen}: giữ nguyên\n`;

        msg += gvCanChuyen.map((gv) => {
          const deXuat = deXuatChoTrong(
            gv,
            lop,
            scheduleMap
          );

          return `- ${gv}: 👉 ${deXuat.replace(/tiết (\d+)/g, "(tiết $1)")}`;
        }).join("\n");

        errorMessages.push(msg.trim());
      }

      // 6. Hiển thị kết quả
      setConflicts(
        errorMessages.length > 0
          ? errorMessages
          : ["✅ Không phát hiện trùng tiết trong TKB"]
      );

      setShowConflicts(true);

    } catch (error) {
      console.error("Lỗi kiểm tra và đề xuất thời khóa biểu:", error);
      alert("Không thể kiểm tra thời khóa biểu. Vui lòng thử lại!");
    }
  };

  //KIỂM TRA XUNG ĐỘT TKB
  const handleCheckSchedule = async () => {
    if (!currentDocId) {
      alert("Vui lòng chọn thời khóa biểu!");
      return;
    }

    try {
      // 1. Lấy dữ liệu thời khóa biểu
      let tkb = {};

      if (currentDocId === "TKB chưa lưu") {
        // TKB vừa xếp tự động: lấy từ ScheduleContext
        tkb = tkbAllTeachers?.[currentDocId] || {};

        if (Object.keys(tkb).length === 0) {
          alert("Không tìm thấy dữ liệu thời khóa biểu vừa xếp!");
          return;
        }

        console.log("🔍 Kiểm tra TKB chưa lưu:", tkb);
      } else {
        // TKB đã lưu: lấy từ Firestore
        const scheduleRef = doc(db, "TKB_GVBM", currentDocId);
        const scheduleSnap = await getDoc(scheduleRef);

        if (!scheduleSnap.exists()) {
          alert("Không tìm thấy thời khóa biểu!");
          return;
        }

        const documentData = scheduleSnap.data();
        tkb = documentData?.tkb || {};

        console.log("🔍 Kiểm tra TKB từ Firestore:", tkb);
      }

      // 2. Lấy danh sách giáo viên được phân công
      const phanCongSnapshot = await getDocs(
        collection(db, "PHANCONG_2025-2026")
      );

      const allowedTeacherIds = new Set(
        phanCongSnapshot.docs
          .filter((item) => {
            const data = item.data();

            return (
              data &&
              data.phanCong &&
              typeof data.phanCong === "object" &&
              Object.keys(data.phanCong).length > 0
            );
          })
          .map((item) => item.id)
      );

      // 3. Gom lịch theo ngày, buổi, tiết và lớp
      const errorsMap = {};

      for (const gvId of Object.keys(tkb)) {
        if (!allowedTeacherIds.has(gvId)) continue;

        const gvData = tkb[gvId];

        if (!gvData || typeof gvData !== "object") continue;

        const gvName = gvData.hoTen || formatGVName(gvId);

        for (const day of Object.keys(gvData)) {
          if (!day.startsWith("Thứ")) continue;

          for (const session of ["morning", "afternoon"]) {
            const periods = gvData[day]?.[session];

            if (!Array.isArray(periods)) continue;

            periods.forEach((tiet, idx) => {
              if (!tiet || typeof tiet !== "object" || !tiet.class) {
                return;
              }

              const lop = String(tiet.class).trim();
              const mon = String(tiet.subject || "?").trim();

              // Ưu tiên tiết được lưu trong dữ liệu,
              // nếu chưa có thì sử dụng vị trí trong mảng
              const periodNumber = Number(tiet.period) || (
                session === "morning" ? idx + 1 : idx + 5
              );

              if (
                !lop ||
                !Number.isInteger(periodNumber) ||
                periodNumber <= 0
              ) {
                return;
              }

              const key = `${day}|${session}|${periodNumber}|${lop}`;

              if (!errorsMap[key]) {
                errorsMap[key] = [];
              }

              errorsMap[key].push({
                gvId,
                gvName,
                subject: mon,
              });
            });
          }
        }
      }

      // 4. Tổng hợp các tiết bị trùng
      const errorMessages = [];

      for (const key in errorsMap) {
        const arr = errorsMap[key];

        if (arr.length <= 1) continue;

        const [day, session, periodNumber, lop] = key.split("|");

        const sessionLabel =
          session === "morning" ? "sáng" : "chiều";

        let msg =
          `Lớp ${lop} (${sessionLabel} ${day}, tiết ${periodNumber}) có ${arr.length} GV cùng dạy:\n`;

        arr.forEach((gv) => {
          msg += `    - ${gv.gvName} (${gv.subject})\n`;
        });

        errorMessages.push(msg.trim());
      }

      // 5. Hiển thị kết quả
      setConflicts(
        errorMessages.length > 0
          ? errorMessages
          : ["✅ Không phát hiện trùng tiết trong TKB"]
      );

      setShowConflicts(true);

    } catch (error) {
      console.error("Lỗi kiểm tra thời khóa biểu:", error);
      alert("Không thể kiểm tra thời khóa biểu. Vui lòng thử lại!");
    }
  };



  // Hàm chuyển gvId thành tên có dấu
  const formatGVName = gvId => {
    const gv = contextRows?.find(r => convertHoTenToId(r.hoTen) === gvId);
    return gv ? gv.hoTen : gvId;
  };

  const checkInlineConflict = (sessionLabel, day, period, lopName) => {
    if (!lopName || !currentDocId || !tkbAllTeachers) return [];

    const sessionKey = sessionLabel === "SÁNG" ? "morning" : "afternoon";
    const conflicts = [];

    const data = tkbAllTeachers[currentDocId] || {};

    for (const gvId in data) {
      const schedule = data[gvId];
      if (!schedule) continue;
      const dayData = schedule[day];
      if (!dayData) continue;
      const buoiData = dayData[sessionKey];
      if (!Array.isArray(buoiData)) continue;

      buoiData.forEach(slot => {
        if (!slot) return;
        if (slot.class === lopName && slot.period === period) {
          conflicts.push({
            gvId,
            lop: slot.class,
            period: slot.period,
            day,
            sessionLabel
          });
        }
      });
    }

    return conflicts;
  };


  const checkInlineConflict_OK = (sessionLabel, day, period, lopName) => {
    if (!lopName || !currentDocId || !tkbAllTeachers) return [];

    const sessionKey = sessionLabel === "SÁNG" ? "morning" : "afternoon";
    const conflictsGV = [];

    // Lấy TKB từ context
    const data = tkbAllTeachers[currentDocId] || {};

    for (const gvId in data) {
      const schedule = data[gvId];
      if (!schedule) continue;
      const dayData = schedule[day];
      if (!dayData) continue;
      const buoiData = dayData[sessionKey];
      if (!Array.isArray(buoiData)) continue;

      buoiData.forEach(slot => {
        if (!slot) return;
        if (slot.class === lopName && slot.period === period) {
          conflictsGV.push(gvId);
        }
      });
    }

    return conflictsGV;
  };

  const handleImportExcel = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setLoading(true);

      const {
        importedTeachers,
        updatedRows,
        updatedDocSchedule,
        firstTeacher,
        subject,
        displaySchedule,
        uniqueClasses,
        savedTo,
      } = await buildImportedTKBState({
        file,
        convertHoTenToId,
        existingRows: rows || [],
        existingScheduleByDoc: tkbAllTeachers || {},
        currentDocId,
        days,
      });

      // === GHI ĐÈ DANH SÁCH GIÁO VIÊN & MÔN DẠY ===
      setRows(updatedRows);
      setContextRows(updatedRows);

      // === CẬP NHẬT DANH SÁCH MÔN HỌC ===
      const nextMonOptions = Array.from(
        new Set(
          updatedRows
            .flatMap((r) => r.monHoc || [])
            .map(normalizeSubjectName)
        )
      ).filter(Boolean);

      setMonOptions(nextMonOptions);

      if (subject) {
        setSelectedMon(subject);
      }

      // === CẬP NHẬT LỊCH TẤT CẢ GIÁO VIÊN ĐƯỢC IMPORT ===
      setTkbAllTeachers((prev) => ({
        ...(prev || {}),
        [currentDocId]: updatedDocSchedule,
      }));

      // === CHỌN GIÁO VIÊN ĐẦU TIÊN ===
      setSelectedGV(firstTeacher);
      setSchedule(displaySchedule);

      // === CẬP NHẬT DANH SÁCH LỚP ===
      setLopOptions(uniqueClasses);

      alert(
        `Import thành công (đã ghi đè dữ liệu cũ)!\n` +
          `Môn: ${subject || "Không xác định"}\n` +
          `Số giáo viên: ${Object.keys(importedTeachers).length}\n` +
          `Số lớp: ${uniqueClasses.length}\n\n` +
          `Dữ liệu đã được xử lý (${savedTo}).`
      );

    } catch (error) {
      console.error("Lỗi import thời khóa biểu:", error);

      alert(
        error.message ||
          "Không thể import thời khóa biểu từ Excel."
      );
    } finally {
      setLoading(false);
      e.target.value = "";
    }
  };

  // Dùng để hiển thị tên lớp + hậu tố môn
  const formatClassSubject = (cell, selectedMon) => {
    if (!cell) return "";

    const lopRaw = String(
      typeof cell === "string" ? cell : cell.class || ""
    ).trim();

    const subjectRaw = String(
      typeof cell === "string" ? "" : cell.subject || ""
    )
      .normalize("NFC")
      .trim()
      .toLowerCase();

    if (!lopRaw) return "";

    // Nếu lớp đã có hậu tố thì giữ nguyên
    if (/\(.+\)$/.test(lopRaw)) return lopRaw;

    const mapping = {
      "công nghệ": "CN",
      "âm nhạc": "AN",
      "mĩ thuật": "MT",
      "mỹ thuật": "MT",
      "đạo đức": "ĐĐ",
      "đđ": "ĐĐ",
      "thể dục": "TD",
      "tin học": "",
      "tnxh": "TNXH",
      "hđtn": "HĐTN"
    };

    const monList = String(selectedMon || "")
      .split(",")
      .map(s => s.normalize("NFC").trim().toLowerCase())
      .filter(Boolean);

    const isMulti = monList.length > 1;

    // Chỉ dạy một môn hoặc môn Tin học: không thêm hậu tố
    if (!isMulti || subjectRaw === "tin học") {
      return lopRaw;
    }

    const vietTat = mapping[subjectRaw] ?? subjectRaw.toUpperCase();

    return vietTat ? `${lopRaw} (${vietTat})` : lopRaw;
  };

  const renderScheduleTable = (session) => {
    const cellWidthTiet = 60;
    const cellWidthDay = 140;

    const headerCellStyle = {
      fontWeight: "bold",
      padding: "4px",
      bgcolor: "#1976d2",
      color: "#fff"
    };

  const optionItems = (lopOptions || [])
    .map(lop => ({ value: lop, label: lop.replace(/\s*\(TH\)$/, "") }))
    .filter((item, i, arr) => arr.findIndex(x => x.value === item.value) === i);

  return (
    <Box
      sx={{
        mt: session === "SÁNG" ? 4 : 2,
        mb: 3,
      }}
    >
      <Typography variant="subtitle1" sx={{ fontWeight: "bold", mb: 2 }}>
        {session}
      </Typography>

      <TableContainer component={Paper}>
        <Table size="small">
          <TableHead>
            <TableRow sx={{ height: 36 }}>
              <TableCell align="center" sx={{ ...headerCellStyle, width: cellWidthTiet }}>
                Tiết
              </TableCell>
              {days.map(day => (
                <TableCell key={day} align="center" sx={{ ...headerCellStyle, width: cellWidthDay }}>
                  {day}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>

          <TableBody>
            {periodsBySession[session].map((period, idx) => (
              <TableRow key={period} sx={{ height: 36 }}>
                <TableCell align="center" sx={{ padding: "4px" }}>{period}</TableCell>

                {days.map(day => {
                  const rawCell = schedule?.[session]?.[day]?.[idx] ?? "";
                  const abbrMap = {
                    "công nghệ": "CN",
                    "âm nhạc": "AN",
                    "mĩ thuật": "MT",
                    "mỹ thuật": "MT",
                    "đạo đức": "ĐĐ",
                    "thể dục": "TD",
                    "tin học": "TH",
                    "tnxh": "TNXH",
                    "hđtn": "HĐTN"
                  };

                  const findBestOption = (rc) => {
                    const opts = lopOptions || [];
                    if (!rc) return "";

                    const abbrMap = {
                      "công nghệ": "CN",
                      "âm nhạc": "AN",
                      "mĩ thuật": "MT",
                      "mỹ thuật": "MT",
                      "đạo đức": "ĐĐ",
                      "thể dục": "TD",
                      "tin học": "TH",
                      "tnxh": "TNXH",
                      "hđtn": "HĐTN"
                    };

                    // Tìm lựa chọn theo lớp và đúng môn học
                    const findByClassAndSubject = (base, subject) => {
                      const matches = opts.filter(o =>
                        o.startsWith(base + " ")
                      );

                      if (!subject) {
                        return matches.length === 1 ? matches[0] : "";
                      }

                      const normalizedSubject = subject
                        .normalize("NFC")
                        .trim()
                        .toLowerCase();

                      const abbr = abbrMap[normalizedSubject];

                      // Ưu tiên khớp chính xác mã viết tắt
                      if (abbr) {
                        const candidate = matches.find(o => {
                          const match = o.match(/\(([^)]+)\)\s*$/);
                          return match && match[1].trim().toUpperCase() === abbr;
                        });

                        if (candidate) return candidate;
                      }

                      // Nếu không có mã viết tắt thì tìm theo tên môn
                      const candidate = matches.find(o =>
                        o.toLowerCase().includes(`(${normalizedSubject})`)
                      );

                      return candidate || "";
                    };

                    if (typeof rc === "object") {
                      const base = (rc.class || "").trim();
                      const subject = (rc.subject || "").trim();

                      if (!base) return "";

                      // Ưu tiên đúng môn được lưu trong dữ liệu
                      const subjectOption = findByClassAndSubject(base, subject);

                      if (subjectOption) return subjectOption;

                      // Chỉ dùng lớp đơn nếu không có lựa chọn theo môn
                      if (opts.includes(base)) return base;

                      return opts.find(o => o.startsWith(base + " ")) || base;
                    }

                    if (typeof rc === "string") {
                      const m = rc.match(/^(.+?)\s*(?:\((.+?)\))?$/);
                      const base = m ? m[1].trim() : rc.trim();
                      const suffix = m && m[2] ? m[2].trim() : "";

                      if (suffix && opts.includes(rc)) return rc;
                      if (opts.includes(base)) return base;

                      return findByClassAndSubject(base, suffix) ||
                        opts.find(o => o.startsWith(base + " ")) ||
                        "";
                    }

                    return "";
                  };

                  /*if (day === "Thứ 6" && session === "CHIỀU" && idx === 2) {
                    console.log("===== KIỂM TRA THỨ SÁU TIẾT 3 =====");
                    console.log("rawCell:", rawCell);
                    console.log("rawCell.class:", rawCell?.class);
                    console.log("rawCell.subject:", rawCell?.subject);
                    console.log("selectedMon:", selectedMon);
                    console.log("lopOptions:", lopOptions);
                    console.log("bestOption:", findBestOption(rawCell));
                  }*/

                  const bestOption = findBestOption(rawCell);

                  const renderLabelFromOption = (opt, rc) => {
                    if (!opt) return "---";

                    // Lấy lớp từ dữ liệu gốc
                    const base = typeof rc === "object" && rc?.class
                      ? String(rc.class).trim()
                      : String(opt).replace(/\s*\([^)]+\)\s*$/, "").trim();

                    if (!base) return "---";

                    // Xác định giáo viên dạy nhiều môn
                    const monList = String(selectedMon || "")
                      .split(",")
                      .map(mon => mon.trim())
                      .filter(Boolean);

                    // Giáo viên chỉ dạy một môn: không có hậu tố
                    if (monList.length <= 1) return base;

                    // Chỉ đọc môn học, tuyệt đối không ghi hoặc cập nhật dữ liệu
                    const subject = typeof rc === "object" && rc?.subject
                      ? rc.subject.normalize("NFC").trim().toLowerCase()
                      : "";

                    // Tin học không có hậu tố
                    if (subject === "tin học") return base;

                    const abbrMap = {
                      "công nghệ": "CN",
                      "âm nhạc": "AN",
                      "mĩ thuật": "MT",
                      "mỹ thuật": "MT",
                      "đạo đức": "ĐĐ",
                      "thể dục": "TD",
                      "tnxh": "TNXH",
                      "hđtn": "HĐTN"
                    };

                    const abbr = abbrMap[subject];

                    return abbr ? `${base} (${abbr})` : base;
                  };
                  
                  return (
                    <TableCell key={day} align="center" sx={{ padding: "4px" }}>
                      <TextField
                        select
                        size="small"
                        value={bestOption}
                        sx={{
                          width: "100%",
                          "& .MuiSelect-icon": { display: "none" },
                          "&:hover .MuiSelect-icon": { display: "block" }
                        }}
                        SelectProps={{
                          renderValue: (selected) =>
                            renderLabelFromOption(selected, rawCell)
                        }}
                        onChange={async (e) => {
                          const newValue = e.target.value;
                          const m = newValue.match(/^(.+?)\s*(?:\((.+?)\))?$/);
                          const base = m ? m[1].trim() : newValue.trim();
                          const suffix = m && m[2] ? m[2].trim() : "";
                          const subjectFromClass =
                            suffix && suffix.toLowerCase() !== "th" ? suffix : "";

                          const conflictsGV = await checkInlineConflict(
                            session,
                            day,
                            idx + 1,
                            base
                          );

                          if (conflictsGV.length > 0) {
                            const messages = conflictsGV.map(
                              (c) =>
                                `⚠️ Trùng tiết với ${formatGVName(c.gvId)} (${c.lop} - tiết ${c.period})`
                            );

                            setInlineConflicts(messages);
                            setTimeout(() => setInlineConflicts([]), 4000);
                            return;
                          }

                          const updatedSchedule = { ...schedule };

                          if (!updatedSchedule[session]) {
                            updatedSchedule[session] = {};
                          }

                          if (!Array.isArray(updatedSchedule[session][day])) {
                            updatedSchedule[session][day] = Array(
                              periodsBySession[session].length
                            ).fill(null);
                          }

                          const isEmptySlot =
                            !base?.trim() && !subjectFromClass?.trim();

                          updatedSchedule[session][day][idx] = isEmptySlot
                            ? null
                            : {
                                class: base.trim(),
                                subject: subjectFromClass.trim(),
                                period: idx + 1
                              };

                          setSchedule(updatedSchedule);

                          setContextRows((prev) =>
                            prev.map((gv) =>
                              gv.hoTen === selectedGV
                                ? { ...gv, tkb: updatedSchedule }
                                : gv
                            )
                          );
                        }}
                      >
                        <MenuItem value="">
                          <em>---</em>
                        </MenuItem>

                        {optionItems.map((item) => (
                          <MenuItem key={item.value} value={item.value}>
                            {item.label}
                          </MenuItem>
                        ))}
                      </TextField>
                    </TableCell>
                  );

                })}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
};

if (loading) return <Box sx={{ display: "flex", justifyContent: "center", mt: 4 }}><CircularProgress /></Box>;

return (
  <Box sx={{ px: { xs: 1, sm: 3 }, py: 4, bgcolor: "#e3f2fd", minHeight: "100vh" }}>
  <Paper
    elevation={4}
    sx={{
      maxWidth: 800,
      mx: "auto",
      p: 3,
      borderRadius: 3,
      position: "relative",
    }}
  >
    {/* Nút Lưu và Import ở góc trên trái */}
    <Box
      sx={{
        position: "absolute",
        top: 8,
        left: 8,
        display: "flex",
        alignItems: "center",
        gap: 0.5,
      }}
    >
      {isAdmin && (
        <Tooltip title="Import thời khóa biểu từ Excel">
          <IconButton
            color="primary"
            component="label"
            disabled={loading}
            sx={{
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
      )}
    </Box>

    <Typography
      variant="h5"
      align="center"
      fontWeight="bold"
      color="primary"
      gutterBottom
      sx={{ mt: 1, mb: 4 }}
    >
      XẾP THỜI KHÓA BIỂU GVBM
    </Typography>

    {/* Chọn GV */}
    <Grid container alignItems="center" sx={{ mt: 4, mb: 1 }} justifyContent="space-between">
      <Box sx={{ display: "flex", gap: 2, flexDirection: "column" }}>
        <Box sx={{ display: "flex", gap: 2 }}>
          <TextField
            select
            label="GV bộ môn"
            value={selectedGV}
            size="small"
            onChange={async e => {
              const hoTen = e.target.value;
              setSelectedGV(hoTen);

              const newSchedule = getGVSchedule(
                hoTen,
                currentDocId,
                tkbAllTeachers
              );
              setSchedule(newSchedule);

              await fetchPhanCongLop(hoTen);
            }}


            sx={{ width: 270 }}
          >
            {(() => {
              const normalizeMon = (value) =>
                String(value || "")
                  .normalize("NFD")
                  .replace(/[\u0300-\u036f]/g, "")
                  .toLowerCase()
                  .trim();

              const getSubjects = (row) => {
                const values = [
                  ...(Array.isArray(row.monHoc)
                    ? row.monHoc
                    : row.monHoc
                      ? [row.monHoc]
                      : []),
                  ...(Array.isArray(row.monDay)
                    ? row.monDay
                    : row.monDay
                      ? [row.monDay]
                      : []),
                  ...(Array.isArray(row.mon)
                    ? row.mon
                    : row.mon
                      ? [row.mon]
                      : []),
                ];

                return [...new Set(values.map(normalizeMon).filter(Boolean))];
              };

              const groups = [
                {
                  label: "ÂM NHẠC",
                  icon: "🎵",
                  match: (s) => s.some((m) => m.includes("am nhac")),
                },
                {
                  label: "MĨ THUẬT",
                  icon: "🎨",
                  match: (s) =>
                    s.some((m) => m.includes("mi thuat") || m.includes("my thuat")),
                },
                {
                  label: "GDTC",
                  icon: "⚽",
                  match: (s) =>
                    s.some(
                      (m) =>
                        m === "gdtc" ||
                        m.includes("giao duc the chat") ||
                        m.includes("the duc")
                    ),
                },
                {
                  label: "TIẾNG ANH",
                  icon: "🌐",
                  match: (s) => s.some((m) => m.includes("tieng anh")),
                },
                {
                  label: "TIN HỌC",
                  icon: "💻",
                  match: (s) => s.some((m) => m.includes("tin hoc")),
                },
                {
                  label: "CÁC MÔN KHÁC",
                  icon: "📚",
                  match: () => true,
                },
              ];

              const getLastName = (name) =>
                String(name || "").trim().split(/\s+/).slice(-1)[0];

              const sortedRows = [...rows].sort((a, b) => {
                const getGroupIndex = (row) => {
                  const subjects = getSubjects(row);
                  const index = groups.findIndex(
                    (group, i) => i < groups.length - 1 && group.match(subjects)
                  );
                  return index === -1 ? groups.length - 1 : index;
                };

                const groupDiff = getGroupIndex(a) - getGroupIndex(b);

                if (groupDiff !== 0) return groupDiff;

                return getLastName(a.hoTen).localeCompare(
                  getLastName(b.hoTen),
                  "vi"
                );
              });

              const menuItems = [];

              groups.forEach((group, groupIndex) => {
                const groupRows = sortedRows.filter((row) => {
                  const subjects = getSubjects(row);

                  if (groupIndex === groups.length - 1) {
                    return !groups
                      .slice(0, -1)
                      .some((g) => g.match(subjects));
                  }

                  return group.match(subjects);
                });

                if (groupRows.length === 0) return;

                // Tiêu đề nhóm
                menuItems.push(
                  <ListSubheader
                    key={`header-${group.label}`}
                    disableSticky
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      gap: 1,
                      py: 1,
                      px: 2,
                      fontSize: "0.75rem",
                      fontWeight: 800,
                      color: "#1769aa",
                      backgroundColor: "#edf5fc",
                      py: 0.5,
                      lineHeight: "28px",
                      borderBottom: "1px solid #d5e4f2",
                      pointerEvents: "none",
                    }}
                  >
                    <Box component="span" sx={{ fontSize: 16 }}>
                      {group.icon}
                    </Box>

                    {group.label}

                    <Box
                      component="span"
                      sx={{
                        ml: "auto",
                        fontSize: "0.7rem",
                        fontWeight: 600,
                        color: "#718096",
                      }}
                    >
                      {groupRows.length}
                    </Box>
                  </ListSubheader>
                );

                // Các giáo viên trong nhóm
                groupRows.forEach((row) => {
                  menuItems.push(
                    <MenuItem
                      key={`teacher-${row.hoTen}`}
                      value={row.hoTen}
                      sx={{
                        pl: 3,
                        py: 0.8,
                        fontSize: "0.875rem",
                      }}
                    >
                      {row.hoTen}
                    </MenuItem>
                  );
                });
              });

              return menuItems;
            })()}
          </TextField>
        </Box>
      </Box>
      <Typography
        variant="body1"
        sx={{
          minWidth: 120,
          textAlign: "right",
          mt: 1,
          color: "#000",
          fontWeight: "bold",
        }}
      >
        Tổng số tiết:{" "}
        <Box component="span" sx={{ color: "red", fontWeight: "bold" }}>
          {tinhTongTiet()}
        </Box>
      </Typography>
    </Grid>

    {/* Thông báo check toàn bộ */}
    {showConflicts && conflicts.length > 0 && (
      <Card
        sx={{ bgcolor: "#fff3e0", border: "1px solid #f39c12", p: 2, mb: 3 }}
      >
        {/* Nội dung thông báo */}
        {updateDone ? (
          <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 1, mb: 2 }}>
            <CheckIcon color="success" sx={{ fontSize: 30 }} />
            <Typography variant="h6" sx={{ color: "success.main", fontWeight: "bold", fontSize: 20 }}>
              Đã chỉnh sửa xong TKB
            </Typography>
          </Box>
        ) : conflicts[0] === "✅ Không phát hiện xung đột TKB" ? (
          <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 1, mb: 2 }}>
            <CheckIcon color="success" sx={{ fontSize: 30 }} />
            <Typography variant="h6" sx={{ color: "success.main", fontWeight: "bold", fontSize: 20 }}>
              Không phát hiện trùng tiết trong TKB
            </Typography>
          </Box>
        ) : (
          <>
            <Typography variant="h6" color="warning.main" sx={{ mb: 2 }}>
              Kiểm tra trùng tiết:
            </Typography>
            <Box sx={{ maxHeight: 400, overflowY: "auto", mb: 2 }}>
              {conflicts.map((c, i) => (
                <Typography key={i} variant="body2" sx={{ whiteSpace: "pre-line", mb: 1 }}>
                  {c}
                </Typography>
              ))}
            </Box>
          </>
        )}

        {/* Nút xử lý */}
        <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", mt: 2 }}>
          <Box sx={{ display: "flex", gap: 2 }}>
            {!updateDone && conflicts[0] !== "✅ Không phát hiện xung đột TKB" ? (
              <>
                {/*<Button
                  variant="contained"
                  color="primary"
                  onClick={handleUpdateConflicts}
                  disabled={updating}
                  startIcon={<CheckCircleIcon />}
                >
                  Đồng ý
                </Button>*/}

                <Box sx={{ display: "flex", justifyContent: "flex-end", mt: 0 }}>
                  <Button
                    variant="contained"
                    size="small"
                    onClick={() => setShowConflicts(false)}
                    disabled={updating}
                    sx={{
                      backgroundColor: '#f57c00',   // màu cam
                      color: 'white',
                      textTransform: 'none',
                      px: 2,                        // padding ngang
                      py: 0.5,                      // padding dọc
                      fontSize: '0.8rem',           // cỡ chữ nhỏ hơn
                      '&:hover': { backgroundColor: '#ef6c00' } // màu cam đậm khi hover
                    }}
                  >
                    Đóng
                  </Button>
                </Box>

              </>
            ) : (
              <Button
                variant="contained"
                size="small"
                onClick={() => setShowConflicts(false)}
                disabled={updating}
                sx={{
                  backgroundColor: '#f57c00',   // màu cam
                  color: 'white',
                  textTransform: 'none',
                  px: 2,                        // padding ngang
                  py: 0.5,                      // padding dọc
                  fontSize: '0.8rem',           // cỡ chữ nhỏ hơn
                  '&:hover': { backgroundColor: '#ef6c00' } // màu cam đậm khi hover
                }}
              >
                Đóng
              </Button>
            )}
          </Box>

          {updating && (
            <Box sx={{ width: 200, textAlign: "center", mt: 2 }}>
              <LinearProgress
                variant="determinate"
                value={progress}
                sx={{ mb: 0, height: 3, borderRadius: 1 }}
              />
              <Typography variant="caption" color="text.secondary">
                Đang cập nhật TKB... {progress}%
              </Typography>
            </Box>
          )}
        </Box>
      </Card>
    )}

    {/* Bảng TKB */}
    {renderScheduleTable("SÁNG")}
    {renderScheduleTable("CHIỀU")}

    {/* ⚡️ Thông báo cảnh báo inline khi nhập */}
    {inlineConflicts.length > 0 && (
      <Box sx={{ my: 2, p: 2, borderRadius: 2, bgcolor: "#ffebee", border: "1px solid #e57373" }}>
        {inlineConflicts.map((msg, i) => (
          <Typography key={i} variant="body2" color="error" sx={{ mb: 0.5 }}>
            {msg}
          </Typography>
        ))}
      </Box>
    )}

    {/* Nút lưu + kiểm tra */}
    <Grid container justifyContent="center" spacing={2}>
      <Grid item>
        {/*<Button
          variant="contained"
          color="primary"
          startIcon={<SaveIcon />}
          onClick={saveTKB_GVBM}
        >
          Lưu
        </Button>*/}
      </Grid>

      <Grid item>
        <Button
          variant="outlined"
          color="secondary"
          startIcon={<CheckIcon />}
          onClick={handleCheckSchedule}
        >
          Kiểm tra
        </Button>
      </Grid>
    </Grid>

    {/* Thanh tiến trình */}
    {/*{saving && (
      <Box sx={{ display: "flex", justifyContent: "center", mt: 2 }}>
        <Box sx={{ width: 200, textAlign: "center" }}>
          <LinearProgress
            variant="determinate"
            value={progress}
            sx={{ mb: 0, height: 3, borderRadius: 1 }}
          />
          <Typography variant="caption" color="text.secondary">
            Đang lưu... {progress}%
          </Typography>
        </Box>
      </Box>
    )}*/}

    {checking && (
      <Box sx={{ display: "flex", justifyContent: "center", mt: 2 }}>
        <Box sx={{ width: 200, textAlign: "center" }}>
          <LinearProgress
            variant="determinate"
            value={progress}
            sx={{ mb: 0, height: 3, borderRadius: 1 }}
          />
          <Typography variant="caption" color="text.secondary">
            Đang kiểm tra... {progress}%
          </Typography>
        </Box>
      </Box>
    )}
  </Paper>
</Box>

  );
}
