import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";

import {
  Box,
  Typography,
  Paper,
  Grid,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  Checkbox,
  CircularProgress,
  RadioGroup,
  FormControlLabel,
  Radio,
  TextField,
  LinearProgress,
  Tooltip,
  IconButton,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import FileUploadOutlinedIcon from "@mui/icons-material/FileUploadOutlined";
import { useParams, useLocation, useNavigate } from "react-router-dom";
import { collection, getDocs, getDoc, doc, setDoc } from "firebase/firestore";
import { db } from "../firebase";

import { importTKB_GVBM } from "../utils/importTKB_GVBM";
import {
  convertTKBToPhanCong,
  findPhanCongByTeacher,
} from "../utils/convertTKBToPhanCong";

const KHOI_KEYS = ["1", "2", "3", "4", "5"];
const DAYS_OF_WEEK = ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6"];
const SESSIONS_OF_DAY = [
  { label: "Sáng", key: "morning" },
  { label: "Chiều", key: "afternoon" },
];

const createDefaultOffTimes = (rawOffTimes = {}) => {
  const result = {};
  DAYS_OF_WEEK.forEach((day) => {
    const dayData = rawOffTimes?.[day] || {};
    result[day] = {
      morning: Boolean(dayData.morning ?? dayData["sáng"] ?? false),
      afternoon: Boolean(dayData.afternoon ?? dayData["chiều"] ?? false),
    };
  });
  return result;
};

const formatAssignmentsFromPhanCong = (monDay = [], phanCong = {}) => {
  const formatted = {};
  (monDay || []).forEach((mon) => {
    formatted[mon] = [];
  });

  if (phanCong && typeof phanCong === "object") {
    Object.entries(phanCong).forEach(([mon, danhSachLop]) => {
      if (!formatted[mon]) formatted[mon] = [];
      formatted[mon] = (danhSachLop || []).map((item) =>
        typeof item === "object"
          ? { lop: item.lop, thinhGiang: Boolean(item.thinhGiang) }
          : { lop: item, thinhGiang: false }
      );
    });
  }

  return formatted;
};

const groupClassesByKhoi = (classList = []) => {
  const grouped = {};
  classList.forEach((lop) => {
    if (!lop) return;
    const khoi = String(lop).split(".")[0];
    if (!grouped[khoi]) grouped[khoi] = [];
    if (!grouped[khoi].includes(lop)) grouped[khoi].push(lop);
  });

  KHOI_KEYS.forEach((khoi) => {
    if (grouped[khoi]) {
      grouped[khoi].sort((a, b) => a.localeCompare(b, "vi", { numeric: true }));
    }
  });

  return grouped;
};

const buildVietTatMap = (monListToSave = [], existingVietTat = {}) => {
  const nextVietTatMon = { ...existingVietTat };
  monListToSave.forEach((mon) => {
    if (!nextVietTatMon[mon]) {
      nextVietTatMon[mon] = mon
        .split(" ")
        .map((tu) => tu[0])
        .join("")
        .toUpperCase();
    }
  });
  return nextVietTatMon;
};

const calculatePeriodsAndTotal = (monListToSave = [], assignments = {}, periods = {}) => {
  let total = 0;
  const normalizedClassPeriods = {};

  monListToSave.forEach((mon) => {
    (assignments[mon] || []).forEach(({ lop }) => {
      const key = `${lop}|${mon}`;
      const soTiet = Number(periods[key] || 1);
      normalizedClassPeriods[key] = soTiet;
      total += soTiet;
    });
  });

  return { normalizedClassPeriods, total };
};

export default function PhanCongLopGVBM() {
  const { gvbmId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const gvbmFromLocation = location.state?.gvbm || null;
  const activeId = gvbmId || gvbmFromLocation?.gvbmId || "";

  const [gvbm, setGVBM] = useState(() =>
    gvbmFromLocation
      ? { hoTen: gvbmFromLocation.hoTen || "", monDay: gvbmFromLocation.monDay || [] }
      : null
  );
  const [dataByKhoi, setDataByKhoi] = useState({});
  const [selectedAssignments, setSelectedAssignments] = useState(() =>
    formatAssignmentsFromPhanCong(
      gvbmFromLocation?.monDay || [],
      gvbmFromLocation?.phanCong || {}
    )
  );
  const [classPeriods, setClassPeriods] = useState(() =>
    gvbmFromLocation?.classPeriods ? { ...gvbmFromLocation.classPeriods } : {}
  );
  const [selectedMon, setSelectedMon] = useState(
    () => gvbmFromLocation?.monDay?.[0] || ""
  );
  const [loadingClasses, setLoadingClasses] = useState(true);
  const [monList, setMonList] = useState(() => gvbmFromLocation?.monDay || []);
  const [vietTatMon, setVietTatMon] = useState(() =>
    gvbmFromLocation?.vietTatMon ? { ...gvbmFromLocation.vietTatMon } : {}
  );
  const [totalPeriods, setTotalPeriods] = useState(() =>
    Number(gvbmFromLocation?.totalPeriods || 0)
  );
  const [thinhGiang, setThinhGiang] = useState(() =>
    Boolean(gvbmFromLocation?.thinhGiang)
  );
  const [offTimes, setOffTimes] = useState(() =>
    createDefaultOffTimes(gvbmFromLocation?.offTimes)
  );

  const [saving, setSaving] = useState(false);
  const importInputRef = useRef(null);
  const [importing, setImporting] = useState(false);

  const persistPhanCong = useCallback(
    async ({
      nextGvbm = gvbm,
      nextMonList = monList,
      nextVietTatMon = vietTatMon,
      nextAssignments = selectedAssignments,
      nextClassPeriods = classPeriods,
      nextOffTimes = offTimes,
      nextThinhGiang = thinhGiang,
    } = {}) => {
      const teacherName = nextGvbm?.hoTen || activeId;
      if (!activeId || !teacherName) return;

      const monListToSave = nextMonList?.length
        ? nextMonList
        : nextGvbm?.monDay || [];
      const vietTatToSave = buildVietTatMap(monListToSave, nextVietTatMon);
      const { normalizedClassPeriods, total } = calculatePeriodsAndTotal(
        monListToSave,
        nextAssignments,
        nextClassPeriods
      );
      const updatedOffTimes = createDefaultOffTimes(nextOffTimes);

      const phanCongToSave = {};
      monListToSave.forEach((mon) => {
        phanCongToSave[mon] = (nextAssignments[mon] || []).map((item) => item.lop);
      });

      const payload = {
        hoTen: teacherName,
        monDay: monListToSave,
        vietTatMon: vietTatToSave,
        phanCong: phanCongToSave,
        classPeriods: normalizedClassPeriods,
        totalPeriods: total,
        offTimes: updatedOffTimes,
        thinhGiang: Boolean(nextThinhGiang),
      };

      setTotalPeriods(total);
      setSaving(true);

      try {
        await setDoc(doc(db, "PHANCONG_2025-2026", activeId), payload);
      } catch (err) {
        console.error("Lỗi khi lưu phân công:", err);
      } finally {
        setSaving(false);
      }
    },
    [
      activeId,
      gvbm,
      monList,
      vietTatMon,
      selectedAssignments,
      classPeriods,
      offTimes,
      thinhGiang,
    ]
  );

  useEffect(() => {
    let total = 0;
    Object.entries(classPeriods).forEach(([key, val]) => {
      const [lop, mon] = key.split("|");
      const assignedLops = selectedAssignments[mon] || [];
      if (assignedLops.some((item) => item.lop === lop)) {
        total += Number(val || 0);
      }
    });
    setTotalPeriods(total);
  }, [selectedAssignments, classPeriods]);

  const applyPhanCongData = (data) => {
    if (!data) return;
    const nextMonDay = data.monDay || [];

    setOffTimes(createDefaultOffTimes(data.offTimes));
    setClassPeriods(data.classPeriods || {});
    setThinhGiang(Boolean(data.thinhGiang));
    setGVBM({ hoTen: data.hoTen || "", monDay: nextMonDay });
    setVietTatMon(data.vietTatMon || {});
    setMonList(nextMonDay);

    setSelectedMon((prevMon) => {
      if (!prevMon || !nextMonDay.includes(prevMon)) {
        return nextMonDay[0] || "";
      }
      return prevMon;
    });

    setSelectedAssignments(formatAssignmentsFromPhanCong(nextMonDay, data.phanCong));
    if (typeof data.totalPeriods === "number") {
      setTotalPeriods(data.totalPeriods);
    }
  };

  useEffect(() => {
    let cancelled = false;

    const loadInitialData = async () => {
      setLoadingClasses(true);

      const classesPromise = getDocs(collection(db, "GVCN_2025-2026"));
      const phanCongPromise = activeId
        ? getDoc(doc(db, "PHANCONG_2025-2026", activeId))
        : Promise.resolve(null);

      try {
        const [classSnapshot, phanCongSnap] = await Promise.all([
          classesPromise,
          phanCongPromise,
        ]);

        if (cancelled) return;

        const classList = classSnapshot.docs
          .map((docSnap) => docSnap.data()?.lop)
          .filter(Boolean);
        setDataByKhoi(groupClassesByKhoi(classList));

        if (phanCongSnap?.exists()) {
          applyPhanCongData(phanCongSnap.data());
        }
      } catch (err) {
        console.error("Lỗi khi tải dữ liệu phân công:", err);
      } finally {
        if (!cancelled) {
          setLoadingClasses(false);
        }
      }
    };

    loadInitialData();

    return () => {
      cancelled = true;
    };
  }, [activeId]);

  const handleThinhGiangChange = (checked) => {
    const nextVal = Boolean(checked);
    setThinhGiang(nextVal);
    persistPhanCong({ nextThinhGiang: nextVal });
  };

  const handleCheckboxChange = (lopName, checked) => {
    if (!selectedMon) return;

    const current = selectedAssignments[selectedMon] || [];
    const nextAssignmentsForMon = checked
      ? [...current, { lop: lopName, thinhGiang: false }]
      : current.filter((item) => item.lop !== lopName);

    const nextAssignments = {
      ...selectedAssignments,
      [selectedMon]: nextAssignmentsForMon,
    };

    const nextClassPeriods = { ...classPeriods };
    const key = `${lopName}|${selectedMon}`;
    if (checked) {
      if (!nextClassPeriods[key]) nextClassPeriods[key] = 1;
    } else {
      delete nextClassPeriods[key];
    }

    setSelectedAssignments(nextAssignments);
    setClassPeriods(nextClassPeriods);

    persistPhanCong({
      nextAssignments,
      nextClassPeriods,
    });
  };

  const handlePeriodChange = (lop, mon, value) => {
    const nextClassPeriods = {
      ...classPeriods,
      [`${lop}|${mon}`]: Number(value),
    };
    setClassPeriods(nextClassPeriods);
    persistPhanCong({ nextClassPeriods });
  };

  const handleToggleKhoi = (khoi, checked) => {
    if (!selectedMon) return;
    const lopTrongKhoi = dataByKhoi[khoi] || [];
    const current = selectedAssignments[selectedMon] || [];
    const currentLops = current.map((item) => item.lop);

    const nextAssignmentsForMon = checked
      ? [
          ...current,
          ...lopTrongKhoi
            .filter((l) => !currentLops.includes(l))
            .map((l) => ({ lop: l, thinhGiang: false })),
        ]
      : current.filter((item) => !lopTrongKhoi.includes(item.lop));

    const nextAssignments = {
      ...selectedAssignments,
      [selectedMon]: nextAssignmentsForMon,
    };

    const nextClassPeriods = { ...classPeriods };
    lopTrongKhoi.forEach((l) => {
      const key = `${l}|${selectedMon}`;
      if (checked) {
        if (!nextClassPeriods[key]) nextClassPeriods[key] = 1;
      } else {
        delete nextClassPeriods[key];
      }
    });

    setSelectedAssignments(nextAssignments);
    setClassPeriods(nextClassPeriods);

    persistPhanCong({
      nextAssignments,
      nextClassPeriods,
    });
  };

  const isKhoiFullySelected = (khoi) => {
    const lopTrongKhoi = dataByKhoi[khoi] || [];
    const current = selectedAssignments[selectedMon]?.map((item) => item.lop) || [];
    return lopTrongKhoi.length > 0 && lopTrongKhoi.every((l) => current.includes(l));
  };

  const handleOffTimeChange = (day, session, value) => {
    const normalizedPrev = createDefaultOffTimes(offTimes);
    const nextOffTimes = {
      ...normalizedPrev,
      [day]: {
        ...normalizedPrev[day],
        [session]: Boolean(value),
      },
    };

    setOffTimes(nextOffTimes);
    persistPhanCong({ nextOffTimes });
  };

  const handleImportExcel = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setImporting(true);

      const result = await importTKB_GVBM(file);
      const converted = convertTKBToPhanCong(result);
      const imported = findPhanCongByTeacher(converted, gvbm?.hoTen);

      if (!imported) {
        alert(`Không tìm thấy giáo viên "${gvbm?.hoTen}" trong file Excel.`);
        return;
      }

      if (!imported.monDay?.length) {
        alert("Không tìm thấy lớp được phân công trong thời khóa biểu.");
        return;
      }

      const formattedAssignments = {};
      imported.monDay.forEach((mon) => {
        formattedAssignments[mon] = (imported.phanCong[mon] || []).map((lop) => ({
          lop,
          thinhGiang: false,
        }));
      });

      const nextGvbm = {
        ...gvbm,
        hoTen: imported.hoTen,
        monDay: imported.monDay,
      };
      const nextVietTatMon = imported.vietTatMon || {};
      const nextClassPeriods = imported.classPeriods || {};

      setMonList(imported.monDay);
      setGVBM(nextGvbm);
      setVietTatMon(nextVietTatMon);
      setSelectedAssignments(formattedAssignments);
      setClassPeriods(nextClassPeriods);
      setSelectedMon(imported.monDay[0] || "");
      setTotalPeriods(imported.totalPeriods || 0);

      await persistPhanCong({
        nextGvbm,
        nextMonList: imported.monDay,
        nextVietTatMon,
        nextAssignments: formattedAssignments,
        nextClassPeriods,
      });

      alert(
        `Đã import phân công thành công!\n\n` +
          `Giáo viên: ${imported.hoTen}\n` +
          `Môn học: ${imported.monDay.join(", ")}\n` +
          `Số lớp: ${Object.values(imported.phanCong).reduce(
            (sum, lops) => sum + lops.length,
            0
          )}\n` +
          `Tổng số tiết: ${imported.totalPeriods}`
      );
    } catch (error) {
      console.error("❌ Lỗi import phân công:", error);
      alert(error.message || "Không thể import dữ liệu Excel.");
    } finally {
      setImporting(false);
      e.target.value = "";
    }
  };

  const rows = useMemo(() => {
    const maxRows = Math.max(...KHOI_KEYS.map((k) => dataByKhoi[k]?.length || 0));
    return Array.from({ length: maxRows }, (_, rowIndex) =>
      KHOI_KEYS.map((khoi) => dataByKhoi[khoi]?.[rowIndex] || null)
    );
  }, [dataByKhoi]);

  return (
    <Box sx={{ px: { xs: 1, sm: 3 }, py: 4, bgcolor: "#e3f2fd", minHeight: "100vh" }}>
      <Paper
        elevation={4}
        sx={{ maxWidth: 900, mx: "auto", p: 3, borderRadius: 3, position: "relative" }}
      >
        <input
          ref={importInputRef}
          type="file"
          accept=".xlsx,.xls"
          hidden
          onChange={handleImportExcel}
        />

        <Tooltip title="Import phân công từ Excel">
          <span>
            <IconButton
              onClick={() => importInputRef.current?.click()}
              disabled={importing}
              sx={{
                position: "absolute",
                top: 8,
                left: 8,
                color: "#1976d2",
              }}
              size="small"
            >
              {importing ? (
                <CircularProgress size={20} />
              ) : (
                <FileUploadOutlinedIcon />
              )}
            </IconButton>
          </span>
        </Tooltip>

        <Tooltip title="Đóng">
          <IconButton
            onClick={() => navigate(-1)}
            sx={{ position: "absolute", top: 8, right: 8, color: "red" }}
            size="small"
          >
            <CloseIcon />
          </IconButton>
        </Tooltip>

        <Typography
          variant="h5"
          align="center"
          fontWeight="bold"
          color="primary"
          gutterBottom
          sx={{ mt: 1, mb: 4 }}
        >
          PHÂN CÔNG GIÁO VIÊN BỘ MÔN
        </Typography>

        <Grid container justifyContent="space-between" alignItems="center" sx={{ mb: 3 }}>
          <Grid item>
            <Box sx={{ display: "flex", alignItems: "center", gap: 2, mb: 1 }}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 3 }}>
                <Typography variant="body1">
                  Giáo viên: <strong>{gvbm?.hoTen || activeId}</strong>
                </Typography>
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={thinhGiang}
                      onChange={(e) => handleThinhGiangChange(e.target.checked)}
                    />
                  }
                  label="Thỉnh giảng"
                />
              </Box>
            </Box>

            <Typography variant="body1">
              Môn học: <strong>{(gvbm?.monDay || monList || []).join(", ")}</strong>
            </Typography>
            <Typography variant="body1" sx={{ mt: 1 }}>
              Tổng số tiết:{" "}
              <span style={{ color: "red", fontWeight: "bold" }}>{totalPeriods}</span>
            </Typography>
          </Grid>
        </Grid>

        {(gvbm?.monDay || monList || []).length > 1 && (
          <Box sx={{ mb: 2 }}>
            <Typography variant="body1" fontWeight="bold" color="primary" gutterBottom>
              Dạy {selectedMon} lớp:
            </Typography>
            <RadioGroup
              row
              value={selectedMon}
              onChange={(e) => setSelectedMon(e.target.value)}
            >
              {(gvbm?.monDay || monList || []).map((mon) => (
                <FormControlLabel key={mon} value={mon} control={<Radio />} label={mon} />
              ))}
            </RadioGroup>
          </Box>
        )}

        {loadingClasses ? (
          <Box sx={{ display: "flex", justifyContent: "center", py: 3 }}>
            <CircularProgress size={28} />
          </Box>
        ) : (
          <Table>
            <TableHead>
              <TableRow>
                {KHOI_KEYS.map((khoi) => (
                  <TableCell key={khoi} align="center">
                    <Box
                      sx={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 1,
                      }}
                    >
                      <Typography fontWeight="bold">Khối {khoi}</Typography>
                      <Checkbox
                        checked={isKhoiFullySelected(khoi)}
                        onChange={(e) => handleToggleKhoi(khoi, e.target.checked)}
                        size="small"
                      />
                    </Box>
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>

            <TableBody>
              {rows.map((row, rowIndex) => (
                <TableRow key={rowIndex}>
                  {row.map((lop, colIndex) => (
                    <TableCell key={colIndex} align="center">
                      {lop && (
                        <Box
                          sx={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: 0.5,
                          }}
                        >
                          <Checkbox
                            size="small"
                            checked={(selectedAssignments[selectedMon] || []).some(
                              (item) => item.lop === lop
                            )}
                            onChange={(e) => handleCheckboxChange(lop, e.target.checked)}
                          />
                          <Typography variant="body2">{lop}</Typography>
                          {(selectedAssignments[selectedMon] || []).some(
                            (item) => item.lop === lop
                          ) && (
                            <TextField
                              key={`${lop}|${selectedMon}`}
                              type="number"
                              size="small"
                              variant="outlined"
                              sx={{
                                ml: 0.5,
                                width: 50,
                                "& .MuiInputBase-input": {
                                  fontSize: 14,
                                  padding: "4px 6px",
                                  height: "24px",
                                },
                              }}
                              value={classPeriods[`${lop}|${selectedMon}`] || 1}
                              onChange={(e) =>
                                handlePeriodChange(lop, selectedMon, e.target.value)
                              }
                            />
                          )}
                        </Box>
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}

        <Box mt={4} sx={{ p: 2, bgcolor: "#f5f5f5", borderRadius: 2 }}>
          <Typography variant="body1" fontWeight="bold" color="primary" gutterBottom>
            Chọn buổi nghỉ
          </Typography>

          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell></TableCell>
                {DAYS_OF_WEEK.map((day) => (
                  <TableCell key={day} align="center">
                    {day}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {SESSIONS_OF_DAY.map(({ label, key }) => (
                <TableRow key={key}>
                  <TableCell>{label}</TableCell>
                  {DAYS_OF_WEEK.map((day) => (
                    <TableCell key={day} align="center">
                      <Checkbox
                        checked={Boolean(offTimes[day]?.[key])}
                        onChange={(e) => handleOffTimeChange(day, key, e.target.checked)}
                      />
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>

        {saving && (
          <Box sx={{ display: "flex", justifyContent: "center", mt: 2 }}>
            <Box sx={{ width: 200, textAlign: "center" }}>
              <LinearProgress sx={{ mb: 0.5, height: 3, borderRadius: 1 }} />
              <Typography variant="caption" color="text.secondary">
                Đang lưu...
              </Typography>
            </Box>
          </Box>
        )}
      </Paper>
    </Box>
  );
}