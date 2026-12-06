import React, { useState, useEffect, useRef } from "react";

import {
  Box,
  Button,
  Card,
  CardContent,
  Typography,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  TableContainer,
  Paper,
  TextField,
  Stack,
  Tooltip,
  IconButton,
  LinearProgress,
  Autocomplete,
} from "@mui/material";

import { useNavigate } from "react-router-dom";

import ExcelJS from "exceljs";
import { saveAs } from "file-saver";

import { db } from "../firebase";

import {
  doc,
  setDoc,
  deleteDoc,
  collection,
  getDocs,
  writeBatch,
} from "firebase/firestore";

import DeleteIcon from "@mui/icons-material/Delete";
import AssignmentIndIcon from "@mui/icons-material/AssignmentInd";
import UploadFileIcon from "@mui/icons-material/UploadFile";
import CalendarMonthIcon from "@mui/icons-material/CalendarMonth";

import { useGVBM } from "../contexts/ContextGVBM";
import { useTKB_GVBM } from "../contexts/ContextTKB_GVBM";

import { importTKB_GVBM } from "../utils/importTKB_GVBM";
import { convertTKBToPhanCong } from "../utils/convertTKBToPhanCong";

export default function DanhSachGVBM({ setUploadHandler }) {
  const navigate = useNavigate();

  const {
    contextRows,
    setContextRows,
    phanCongById,
    setPhanCongById,
    updatePhanCongById,
  } = useGVBM();
  const { tkbRows, setTkbRows } = useTKB_GVBM();

  const initialRows = contextRows?.length ? contextRows : tkbRows || [];

  const [rows, setRows] = useState(initialRows);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);

  const [editingCell, setEditingCell] = useState(null);

  const [monOptions, setMonOptions] = useState(() => [
    ...new Set(initialRows.flatMap((item) => item.monDay || [])),
  ]);
  const monInputRef = useRef(null);

  const [newRow, setNewRow] = useState({
    hoTen: "",
    monHoc: [],
    gvbmId: "",
  });

  const generateGvbmId = (name) =>
    name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/\s+/g, "_")
      .trim();

  const normalizeTeacherNameLocal = (name = "") =>
    String(name)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[đĐ]/g, "d")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();

  const formatSubjectName = (subject = "") => {
    const abbreviations = {
      TNXH: "TNXH",
      HĐTN: "HĐTN",
      GDTC: "GDTC",
      ĐĐ: "ĐĐ",
      CN: "CN",
      AN: "AN",
      MT: "MT",
    };

    return String(subject)
      .split(",")
      .map((item) => {
        const value = item.trim();

        if (!value) return "";

        const normalized = value
          .normalize("NFC")
          .replace(/\s+/g, "")
          .toLocaleUpperCase("vi");

        if (abbreviations[normalized]) {
          return abbreviations[normalized];
        }

        return value
          .toLocaleLowerCase("vi")
          .replace(/(^|[\s-])(\p{L})/gu, (match, separator, letter) =>
            separator + letter.toLocaleUpperCase("vi")
          );
      })
      .filter(Boolean)
      .join(", ");
  };

  const parseSubjectsInput = (rawInput) => {
    const list = Array.isArray(rawInput)
      ? rawInput
      : String(rawInput || "").split(",");

    const formatted = list
      .map((item) => formatSubjectName(String(item || "").trim()))
      .filter(Boolean);

    return [...new Set(formatted)];
  };

  const sortAndIndexRows = (list) => {
    const getLastName = (fullName = "") =>
      fullName.trim().split(" ").slice(-1)[0].toLowerCase();

    return [...list]
      .sort((a, b) => {
        const monA = a.monDay?.[0] || "";
        const monB = b.monDay?.[0] || "";

        const monCompare = monA.localeCompare(monB, "vi");
        if (monCompare !== 0) return monCompare;

        return getLastName(a.hoTen).localeCompare(getLastName(b.hoTen), "vi");
      })
      .map((item, index) => ({
        ...item,
        stt: index + 1,
      }));
  };

  const syncRowsState = (finalRows) => {
    setRows(finalRows);
    setContextRows(finalRows);
    setTkbRows(finalRows);
    setMonOptions([...new Set(finalRows.flatMap((r) => r.monDay || []))]);
  };

  const getMonDayFromAssignment = (assignment, fallbackMonDay = []) => {
    const uniqueSubjects = (list) => {
      const formatted = list.filter(Boolean).map(formatSubjectName);

      return [...new Set(formatted)];
    };

    if (Array.isArray(assignment?.monDay) && assignment.monDay.length > 0) {
      return uniqueSubjects(assignment.monDay);
    }

    const subjects = [];
    const classPeriods = assignment?.classPeriods || {};

    Object.keys(classPeriods).forEach((key) => {
      const parts = String(key).split("|");

      if (parts.length >= 2) {
        subjects.push(parts.slice(1).join("|").trim());
      }
    });

    if (subjects.length > 0) {
      return uniqueSubjects(subjects);
    }

    return Array.isArray(fallbackMonDay)
      ? uniqueSubjects(fallbackMonDay)
      : [];
  };

  const fetchData = async (showLoading = true) => {
    if (showLoading) setLoading(true);

    try {
      const [teacherSnapshot, assignmentSnapshot] = await Promise.all([
        getDocs(collection(db, "GVBM_2025-2026")),
        getDocs(collection(db, "PHANCONG_2025-2026")),
      ]);

      const assignmentMap = new Map();
      const nextPhanCongById = {};

      assignmentSnapshot.docs.forEach((docSnap) => {
        const data = docSnap.data() || {};
        assignmentMap.set(docSnap.id, data);
        nextPhanCongById[docSnap.id] = {
          ...data,
          gvbmId: docSnap.id,
        };
      });

      const data = teacherSnapshot.docs
        .map((docSnap) => {
          const teacherData = docSnap.data() || {};
          const assignment = assignmentMap.get(docSnap.id) || null;

          const monDay = getMonDayFromAssignment(
            assignment,
            teacherData.monDay || []
          );

          return {
            hoTen: teacherData.hoTen || "",
            monDay,
            gvbmId: docSnap.id,
            vietTatMon: assignment?.vietTatMon || {},
            classPeriods: assignment?.classPeriods || {},
            phanCong: assignment?.phanCong || {},
            offTimes: assignment?.offTimes || {},
            thinhGiang: Boolean(assignment?.thinhGiang),
            totalPeriods: Number(assignment?.totalPeriods || 0),
          };
        })
        .filter((item) => item.hoTen);

      const finalData = sortAndIndexRows(data);

      setPhanCongById(nextPhanCongById);
      syncRowsState(finalData);
    } catch {
    } finally {
      if (showLoading) setLoading(false);
    }
  };

  useEffect(() => {
    fetchData(initialRows.length === 0);
  }, []);

  const handleAddRow = async () => {
    const trimmedName = newRow.hoTen.trim();
    if (!trimmedName) return;

    const gvbmId = generateGvbmId(trimmedName);
    const rawInput = monInputRef.current?.value?.trim();

    const selected = Array.isArray(newRow.monHoc)
      ? newRow.monHoc
      : [newRow.monHoc].filter(Boolean);

    const monDayArray = parseSubjectsInput([
      ...selected,
      ...(rawInput ? rawInput.split(",") : []),
    ]);

    const finalRows = sortAndIndexRows([
      ...rows,
      {
        ...newRow,
        hoTen: trimmedName,
        gvbmId,
        monDay: monDayArray,
      },
    ]);

    syncRowsState(finalRows);
    updatePhanCongById(gvbmId, {
      gvbmId,
      hoTen: trimmedName,
      monDay: monDayArray,
    });

    setNewRow({
      hoTen: "",
      monHoc: [],
      gvbmId: "",
    });

    if (monInputRef.current) {
      monInputRef.current.value = "";
    }

    try {
      await setDoc(doc(db, "GVBM_2025-2026", gvbmId), {
        hoTen: trimmedName,
        monDay: monDayArray,
      });
    } catch {}
  };

  const startCellEdit = (rowIndex, field) => {
    const target = rows[rowIndex];
    if (!target) return;

    const currentVal =
      field === "monDay"
        ? [...(target.monDay || [])]
        : target.hoTen || "";

    setEditingCell({
      rowIndex,
      field,
      value: currentVal,
      originalValue: currentVal,
    });
  };

  const cancelCellEdit = () => {
    setEditingCell(null);
  };

  const commitCellEdit = async (overrideValue) => {
    if (!editingCell) return;

    const { rowIndex, field, value, originalValue } = editingCell;
    const rawValue = overrideValue !== undefined ? overrideValue : value;
    setEditingCell(null);

    const currentRow = rows[rowIndex];
    if (!currentRow) return;

    if (field === "monDay") {
      const nextMonDay = parseSubjectsInput(rawValue);
      const prevMonDay = parseSubjectsInput(originalValue || []);

      if (
        nextMonDay.length === prevMonDay.length &&
        nextMonDay.every((m, idx) => m === prevMonDay[idx])
      ) {
        return;
      }

      const gvbmId =
        currentRow.gvbmId || generateGvbmId(currentRow.hoTen || "");
      const hoTen = (currentRow.hoTen || "").trim();

      const nextList = [...rows];
      nextList[rowIndex] = {
        ...currentRow,
        monDay: nextMonDay,
      };

      const finalRows = sortAndIndexRows(nextList);
      syncRowsState(finalRows);

      const oldPhanCong = phanCongById?.[gvbmId] || {};
      const mergedPhanCong = {
        ...oldPhanCong,
        gvbmId,
        hoTen,
        monDay: nextMonDay,
      };

      setPhanCongById((prev) => ({
        ...prev,
        [gvbmId]: mergedPhanCong,
      }));

      try {
        await setDoc(doc(db, "GVBM_2025-2026", gvbmId), {
          hoTen,
          monDay: nextMonDay,
        });

        if (Object.keys(oldPhanCong).length > 0) {
          await setDoc(doc(db, "PHANCONG_2025-2026", gvbmId), mergedPhanCong);
        }
      } catch {}
      return;
    }

    const trimmedVal = String(rawValue ?? "").trim();
    const trimmedOrig = String(originalValue ?? "").trim();

    if (!trimmedVal || trimmedVal === trimmedOrig) {
      return;
    }

    const nextHoTen = trimmedVal;
    const nextMonDay = parseSubjectsInput(currentRow.monDay || []);
    const oldGvbmId =
      currentRow.gvbmId || generateGvbmId(currentRow.hoTen || "");
    const nextGvbmId = generateGvbmId(nextHoTen);

    const nextList = [...rows];
    nextList[rowIndex] = {
      ...currentRow,
      hoTen: nextHoTen,
      gvbmId: nextGvbmId,
      monDay: nextMonDay,
    };

    const finalRows = sortAndIndexRows(nextList);
    syncRowsState(finalRows);

    const oldPhanCong = phanCongById?.[oldGvbmId] || {};
    const mergedPhanCong = {
      ...oldPhanCong,
      gvbmId: nextGvbmId,
      hoTen: nextHoTen,
      monDay: nextMonDay,
    };

    setPhanCongById((prev) => {
      const next = { ...prev };
      if (oldGvbmId && oldGvbmId !== nextGvbmId) {
        delete next[oldGvbmId];
      }
      next[nextGvbmId] = mergedPhanCong;
      return next;
    });

    try {
      await setDoc(doc(db, "GVBM_2025-2026", nextGvbmId), {
        hoTen: nextHoTen,
        monDay: nextMonDay,
      });

      if (Object.keys(oldPhanCong).length > 0) {
        await setDoc(doc(db, "PHANCONG_2025-2026", nextGvbmId), mergedPhanCong);
      }

      if (oldGvbmId && oldGvbmId !== nextGvbmId) {
        await deleteDoc(doc(db, "GVBM_2025-2026", oldGvbmId));
        if (Object.keys(oldPhanCong).length > 0) {
          await deleteDoc(doc(db, "PHANCONG_2025-2026", oldGvbmId));
        }
      }
    } catch {}
  };

  const handleDeleteRow = async (gvbmId) => {
    const row = rows.find((r) => r.gvbmId === gvbmId);
    if (!row) return;

    try {
      await deleteDoc(doc(db, "GVBM_2025-2026", gvbmId));

      const updatedRows = sortAndIndexRows(
        rows.filter((r) => r.gvbmId !== gvbmId)
      );

      syncRowsState(updatedRows);

      setPhanCongById((prev) => {
        const next = { ...prev };
        delete next[gvbmId];
        return next;
      });
    } catch {}
  };

  const handleExport = async () => {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("GVBoMon");

    worksheet.addRow(["Họ và Tên", "Môn học"]);
    rows.forEach((r) => {
      worksheet.addRow([r.hoTen, (r.monDay || []).join(", ")]);
    });

    const buffer = await workbook.xlsx.writeBuffer();
    saveAs(new Blob([buffer]), "DanhSachGVBoMon.xlsx");
  };

  const handleAssignClasses = (row) => {
    const cachedPhanCong = phanCongById?.[row.gvbmId] || {};

    navigate(`/phan-cong-lop-gvbm/${row.gvbmId}`, {
      state: {
        gvbm: {
          ...row,
          ...cachedPhanCong,
          gvbmId: row.gvbmId,
        },
      },
    });
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    setProgress(0);

    try {
      const snapshot = await getDocs(collection(db, "GVBM_2025-2026"));
      const deleteBatch = writeBatch(db);
      snapshot.docs.forEach((docSnap) => {
        deleteBatch.delete(docSnap.ref);
      });
      await deleteBatch.commit();

      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(await file.arrayBuffer());
      const worksheet = workbook.worksheets[0];

      const dataMap = new Map();
      const totalRows = Math.max(worksheet.rowCount - 3, 1);

      for (let rowNumber = 4; rowNumber <= worksheet.rowCount; rowNumber++) {
        const row = worksheet.getRow(rowNumber);
        const hoTen = row.getCell(2).value?.toString().trim();
        const monHoc = row.getCell(3).value?.toString().trim();

        if (!hoTen || !monHoc) continue;

        const gvbmId = generateGvbmId(hoTen);
        const formattedMon = formatSubjectName(monHoc);

        if (!dataMap.has(gvbmId)) {
          dataMap.set(gvbmId, {
            hoTen,
            monDay: [formattedMon],
            gvbmId,
          });
        } else {
          const existing = dataMap.get(gvbmId);
          if (!existing.monDay.includes(formattedMon)) {
            existing.monDay.push(formattedMon);
          }
        }

        setProgress(Math.round(((rowNumber - 3) / totalRows) * 100));
      }

      const data = Array.from(dataMap.values());

      for (let i = 0; i < data.length; i += 450) {
        const batch = writeBatch(db);
        data.slice(i, i + 450).forEach((item) => {
          const docRef = doc(db, "GVBM_2025-2026", item.gvbmId);
          batch.set(docRef, {
            hoTen: item.hoTen,
            monDay: item.monDay,
          });
        });
        await batch.commit();
      }

      const finalData = sortAndIndexRows(data);
      syncRowsState(finalData);
    } catch {
    } finally {
      setLoading(false);
      setProgress(0);
      e.target.value = "";
    }
  };

  const handleImportTKB = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    setProgress(0);

    try {
      const result = await importTKB_GVBM(file);
      setProgress(20);

      const converted = convertTKBToPhanCong(result);
      setProgress(40);

      const teacherSnapshot = await getDocs(collection(db, "GVBM_2025-2026"));
      const teachers = teacherSnapshot.docs.map((docSnap) => ({
        gvbmId: docSnap.id,
        ...docSnap.data(),
      }));

      if (teachers.length === 0) return;

      const assignmentSnapshot = await getDocs(
        collection(db, "PHANCONG_2025-2026")
      );
      const oldAssignments = new Map();
      assignmentSnapshot.docs.forEach((docSnap) => {
        oldAssignments.set(docSnap.id, docSnap.data());
      });

      setProgress(55);

      const pending = [];
      const convertedItems = Object.values(converted || {});

      convertedItems.forEach((item) => {
        if (!item.hoTen || !item.monDay?.length) return;

        const importedName = normalizeTeacherNameLocal(item.hoTen);
        const teacher = teachers.find(
          (t) => normalizeTeacherNameLocal(t.hoTen) === importedName
        );
        if (!teacher) return;

        const oldData = oldAssignments.get(teacher.gvbmId) || {};

        const payload = {
          hoTen: teacher.hoTen,
          monDay: item.monDay || [],
          vietTatMon: item.vietTatMon || {},
          phanCong: item.phanCong || {},
          classPeriods: item.classPeriods || {},
          totalPeriods: Number(item.totalPeriods || 0),
          offTimes: oldData.offTimes || {},
          thinhGiang: oldData.thinhGiang ?? false,
        };

        pending.push({
          id: teacher.gvbmId,
          payload,
        });
      });

      const uniquePending = Array.from(
        new Map(pending.map((item) => [item.id, item])).values()
      );

      setProgress(70);

      if (uniquePending.length === 0) return;

      for (let i = 0; i < uniquePending.length; i += 450) {
        const batch = writeBatch(db);
        const chunk = uniquePending.slice(i, i + 450);

        chunk.forEach(({ id, payload }) => {
          const docRef = doc(db, "PHANCONG_2025-2026", id);
          batch.set(docRef, payload);
        });

        await batch.commit();
        const savedCount = Math.min(i + chunk.length, uniquePending.length);
        setProgress(70 + Math.round((savedCount / uniquePending.length) * 30));
      }

      setPhanCongById((prev) => {
        const next = { ...prev };
        uniquePending.forEach(({ id, payload }) => {
          next[id] = {
            ...next[id],
            ...payload,
            gvbmId: id,
          };
        });
        return next;
      });

      await fetchData(false);
    } catch {
    } finally {
      setLoading(false);
      setProgress(0);
      e.target.value = "";
    }
  };

  useEffect(() => {
    if (setUploadHandler) {
      setUploadHandler(() => handleFileUpload);
      return () => setUploadHandler(null);
    }
  }, [setUploadHandler]);

  const renderEditableCell = (row, idx, field) => {
    const isEditingThisCell =
      editingCell && editingCell.rowIndex === idx && editingCell.field === field;

    const displayValue =
      field === "monDay" ? (row.monDay || []).join(", ") : row.hoTen || "";

    return (
      <TableCell
        onClick={() => {
          if (!isEditingThisCell) startCellEdit(idx, field);
        }}
        sx={{
          cursor: "pointer",
          maxWidth: field === "hoTen" ? "180px" : "240px",
        }}
      >
        {isEditingThisCell ? (
          field === "monDay" ? (
            <Autocomplete
              multiple
              freeSolo
              size="small"
              openOnFocus
              disableCloseOnSelect
              options={monOptions}
              value={Array.isArray(editingCell.value) ? editingCell.value : []}
              onClick={(e) => e.stopPropagation()}
              onChange={(_, nextVal) => {
                setEditingCell((prev) =>
                  prev ? { ...prev, value: nextVal } : null
                );
              }}
              onBlur={() => commitCellEdit()}
              renderInput={(params) => (
                <TextField
                  {...params}
                  autoFocus
                  placeholder="Chọn môn..."
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      e.preventDefault();
                      cancelCellEdit();
                    } else if (e.key === "Enter" && !e.target.value) {
                      e.preventDefault();
                      commitCellEdit();
                    }
                  }}
                />
              )}
              sx={{
                minWidth: 180,
                "& .MuiChip-root": {
                  height: 20,
                  fontSize: "0.75rem",
                  my: 0.25,
                },
              }}
            />
          ) : (
            <TextField
              size="small"
              fullWidth
              autoFocus
              value={editingCell.value}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) =>
                setEditingCell((prev) =>
                  prev ? { ...prev, value: e.target.value } : null
                )
              }
              onBlur={() => commitCellEdit()}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  commitCellEdit();
                } else if (e.key === "Escape") {
                  e.preventDefault();
                  cancelCellEdit();
                }
              }}
              inputProps={{
                style: {
                  padding: "3px 6px",
                  fontSize: "0.875rem",
                },
              }}
            />
          )
        ) : (
          <Box
            component="span"
            sx={{
              display: "block",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
              px: 0.5,
              py: 0.25,
              borderRadius: 1,
              "&:hover": {
                bgcolor: "action.hover",
              },
            }}
          >
            {displayValue || "—"}
          </Box>
        )}
      </TableCell>
    );
  };

  return (
    <Box
      sx={{
        mt: 1.5,
        pt: "20px",
        pb: 6,
        px: { xs: 1, sm: 2 },
        bgcolor: "#e3f2fd",
        minHeight: "100vh",
      }}
    >
      <Card
        elevation={6}
        sx={{
          maxWidth: 900,
          mx: "auto",
          borderRadius: 3,
          overflow: "hidden",
        }}
      >
        <CardContent
          sx={{
            p: { xs: 2, md: 3 },
          }}
        >
          <Box
            sx={{
              position: "relative",
              mt: 1,
              mb: 4,
            }}
          >
            <Box
              sx={{
                display: "flex",
                gap: 1,
                position: "absolute",
                top: -14,
                left: -8,
              }}
            >
              <Tooltip title="Nhập danh sách giáo viên từ Excel">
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
                    onChange={async (e) => {
                      await handleFileUpload(e);
                      e.target.value = "";
                    }}
                  />
                </IconButton>
              </Tooltip>

              {/*<Tooltip title="Import thời khóa biểu và phân công tất cả giáo viên">
                <IconButton
                  color="success"
                  component="label"
                  disabled={loading}
                  sx={{
                    bgcolor: "#2e7d32",
                    color: "#fff",
                    "&:hover": {
                      bgcolor: "#1b5e20",
                    },
                  }}
                  size="small"
                >
                  <CalendarMonthIcon />

                  <input
                    type="file"
                    hidden
                    accept=".xlsx,.xls"
                    onChange={handleImportTKB}
                  />
                </IconButton>
              </Tooltip>*/}
            </Box>

            <Typography
              variant="h5"
              align="center"
              fontWeight="bold"
              sx={{
                color: "#1976d2",
                mb: 2,
              }}
            >
              GIÁO VIÊN BỘ MÔN
            </Typography>
          </Box>

          {loading && (
            <Box
              sx={{
                width: "50%",
                maxWidth: 200,
                mx: "auto",
                mb: 1,
              }}
            >
              <LinearProgress
                variant="determinate"
                value={progress}
                sx={{
                  height: 4,
                  borderRadius: 3,
                }}
              />

              <Typography
                variant="caption"
                color="text.secondary"
                align="center"
                sx={{
                  mt: 0.5,
                  display: "block",
                }}
              >
                Đang cập nhật dữ liệu... ({progress}%)
              </Typography>
            </Box>
          )}

          <TableContainer component={Paper}>
            <Table
              size="small"
              stickyHeader
              sx={{
                "& .MuiTableCell-root": {
                  px: 1,
                  py: 0.5,
                  fontSize: "0.95rem", // cỡ chữ chung cho các ô trong bảng (ví dụ 15px, mặc định small là ~12px-13px)
                },
                "& .MuiTableHead-root .MuiTableCell-root": {
                  fontSize: "0.875rem", // cỡ chữ riêng cho dòng tiêu đề cột (tùy chỉnh nếu cần)
                },
              }}
            >
              <TableHead>
                <TableRow>
                  <TableCell
                    align="center"
                    sx={{
                      backgroundColor: "#1976d2",
                      color: "#fff",
                      fontWeight: "bold",
                      textTransform: "uppercase",
                      width: "60px",
                    }}
                  >
                    STT
                  </TableCell>

                  <TableCell
                    align="center"
                    sx={{
                      backgroundColor: "#1976d2",
                      color: "#fff",
                      fontWeight: "bold",
                      textTransform: "uppercase",
                    }}
                  >
                    Họ và Tên
                  </TableCell>

                  <TableCell
                    align="center"
                    sx={{
                      backgroundColor: "#1976d2",
                      color: "#fff",
                      fontWeight: "bold",
                      textTransform: "uppercase",
                      width: "200px",
                      maxWidth: "200px",
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    Môn
                  </TableCell>

                  <TableCell
                    align="center"
                    sx={{
                      backgroundColor: "#1976d2",
                      color: "#fff",
                      fontWeight: "bold",
                      textTransform: "uppercase",
                      width: "100px",
                    }}
                  >
                    Dạy lớp
                  </TableCell>

                  <TableCell
                    align="center"
                    sx={{
                      backgroundColor: "#1976d2",
                      color: "#fff",
                      fontWeight: "bold",
                      textTransform: "uppercase",
                      width: "150px",
                      whiteSpace: "nowrap",
                    }}
                  >
                    Xóa
                  </TableCell>
                </TableRow>
              </TableHead>

              <TableBody>
                {rows.map((row, idx) => (
                  <TableRow
                    key={row.gvbmId}
                    sx={{
                      "&:hover .action-icon": {
                        opacity: 1,
                        transition: "opacity 0.3s ease",
                      },
                      transition: "background-color 0.2s ease",
                      "&:hover": {
                        backgroundColor: "#f5f5f5",
                      },
                    }}
                  >
                    <TableCell align="center">
                      {row.stt}
                    </TableCell>

                    {renderEditableCell(row, idx, "hoTen")}

                    {renderEditableCell(row, idx, "monDay")}

                    <TableCell align="center">
                      <Tooltip title="Phân công lớp">
                        <IconButton
                          size="small"
                          onClick={() =>
                            handleAssignClasses(row)
                          }
                          sx={{
                            color: "#1976d2",
                            "&:active": {
                              bgcolor:
                                "rgba(25, 118, 210, 0.2)",
                              transform: "scale(1.1)",
                            },
                          }}
                        >
                          <AssignmentIndIcon />
                        </IconButton>
                      </Tooltip>
                    </TableCell>

                    <TableCell align="center">
                      <Stack
                        direction="row"
                        spacing={1}
                        justifyContent="center"
                      >
                        <Tooltip title="Xóa">
                          <IconButton
                            size="small"
                            onClick={() =>
                              handleDeleteRow(row.gvbmId)
                            }
                            className="action-icon"
                            sx={{
                              opacity: 0,
                              color: "#d32f2f",
                              "&:active": {
                                bgcolor:
                                  "rgba(211, 47, 47, 0.2)",
                                transform: "scale(1.1)",
                              },
                            }}
                          >
                            <DeleteIcon />
                          </IconButton>
                        </Tooltip>
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>

          <Box
            sx={{
              display: "flex",
              flexWrap: "wrap",
              gap: 1.5,
              mt: 3,
              justifyContent: { xs: "center", sm: "flex-start" },
              alignItems: "center",
            }}
          >
            <TextField
              label="Họ và Tên"
              value={newRow.hoTen}
              onChange={(e) =>
                setNewRow({ ...newRow, hoTen: e.target.value })
              }
              size="small"
              sx={{
                flex: { xs: "1 1 100%", sm: 1 },
                minWidth: { xs: "100%", sm: "auto" },
              }}
            />

            <Autocomplete
              multiple
              freeSolo
              options={monOptions}
              value={newRow.monHoc}
              onChange={(_, nextVal) =>
                setNewRow({ ...newRow, monHoc: nextVal })
              }
              size="small"
              sx={{ minWidth: 200, flex: 1 }}
              renderInput={(params) => (
                <TextField {...params} inputRef={monInputRef} label="Môn dạy" />
              )}
            />

            <Button variant="contained" onClick={handleAddRow}>
              Thêm
            </Button>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}