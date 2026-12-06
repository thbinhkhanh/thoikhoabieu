import React, { useState, useEffect } from "react";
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
import ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import { db } from "../firebase";
import { doc, setDoc, deleteDoc, writeBatch, collection, getDocs } from "firebase/firestore";
import { useGVCN } from "../contexts/ContextGVCN";
import DeleteIcon from "@mui/icons-material/Delete";
import UploadFileIcon from "@mui/icons-material/UploadFile";

export default function DanhSachGVCN({ setUploadHandler }) {
  const { contextRows, setContextRows } = useGVCN();

  const [rows, setRows] = useState(() => (Array.isArray(contextRows) ? contextRows : []));
  const [newRow, setNewRow] = useState({ hoTen: "", lop: "" });
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [showAlert, setShowAlert] = useState(false);
  const [success, setSuccess] = useState(false);
  const [message, setMessage] = useState("");
  const danhSachLop = [...new Set(rows.map((row) => row.lop).filter(Boolean))];

  // Trạng thái ô đang sửa trực tiếp: { rowKey, field: "hoTen" | "lop", value, originalValue }
  const [editingCell, setEditingCell] = useState(null);

  const syncRows = (finalData) => {
    setRows(finalData);
    setContextRows(finalData);
  };

  useEffect(() => {
    if (Array.isArray(contextRows) && contextRows.length > 0 && rows.length === 0) {
      setRows(contextRows);
    }
  }, [contextRows, rows.length]);

  const sortAndReindex = (list) => {
    const sorted = [...list].sort((a, b) =>
      String(a.lop || "").localeCompare(String(b.lop || ""), "vi", { sensitivity: "base" })
    );
    return sorted.map((item, index) => ({
      ...item,
      stt: index + 1,
    }));
  };

  const fetchData = async (showSpinner = true) => {
    if (showSpinner) setLoading(true);
    setShowAlert(false);

    try {
      const querySnapshot = await getDocs(collection(db, "GVCN_2025-2026"));

      const rawData = querySnapshot.docs
        .map((docSnap) => {
          const { hoTen, lop } = docSnap.data() || {};
          return { hoTen, lop };
        })
        .filter((item) => item.hoTen && item.lop);

      const data = sortAndReindex(rawData);
      syncRows(data);

      setSuccess(true);
      setMessage("Tải dữ liệu từ Firestore thành công!");
    } catch (err) {
      console.error("❌ Lỗi khi tải dữ liệu:", err);
      setSuccess(false);
      setMessage("Không thể tải dữ liệu từ Firestore.");
    } finally {
      if (showSpinner) setLoading(false);
      setShowAlert(true);
      setTimeout(() => setShowAlert(false), 4000);
    }
  };

  useEffect(() => {
    const hasCached = Array.isArray(contextRows) && contextRows.length > 0;
    fetchData(!hasCached);
  }, []);

  // Upload từ Excel
  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setLoading(true);
    setProgress(0);
    setShowAlert(false);

    try {
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(await file.arrayBuffer());
      const worksheet = workbook.worksheets[0];

      let data = [];
      const batch = writeBatch(db);
      const totalRows = worksheet.rowCount - 3;

      for (let rowNumber = 4; rowNumber <= worksheet.rowCount; rowNumber++) {
        const row = worksheet.getRow(rowNumber);
        const hoTen = row.getCell(2).value?.toString().trim() || "";
        const lop = row.getCell(3).value?.toString().trim() || "";

        if (hoTen && lop) {
          data.push({ stt: data.length + 1, hoTen, lop });

          const docRef = doc(db, "GVCN_2025-2026", lop);
          batch.set(docRef, { hoTen, lop });

          const percent = Math.round(((rowNumber - 3) / totalRows) * 100);
          setProgress(percent);
        }
      }

      data = sortAndReindex(data);

      await batch.commit();
      syncRows(data);

      setSuccess(true);
      setMessage("Tải dữ liệu thành công!");
    } catch (err) {
      console.error("Lỗi khi ghi Firestore:", err);
      setSuccess(false);
      setMessage("Đã xảy ra lỗi khi tải dữ liệu.");
    }

    setLoading(false);
    setShowAlert(true);
    setTimeout(() => setShowAlert(false), 4000);
  };

  useEffect(() => {
    if (setUploadHandler) {
      setUploadHandler(() => handleFileUpload);
      return () => setUploadHandler(null);
    }
  }, [setUploadHandler]);

  // Thêm hàng thủ công
  const handleAddRow = async () => {
    const hoTen = newRow.hoTen.trim();
    const lop = newRow.lop.trim();

    if (!hoTen || !lop) return;

    const isDuplicate = rows.some(
      (row) =>
        row.hoTen.trim().toLowerCase() === hoTen.toLowerCase() &&
        row.lop.trim().toLowerCase() === lop.toLowerCase()
    );

    if (isDuplicate) {
      console.warn("Giáo viên đã tồn tại cho lớp này.");
      return;
    }

    const updatedRows = sortAndReindex([...rows, { hoTen, lop }]);
    syncRows(updatedRows);

    try {
      const docRef = doc(db, "GVCN_2025-2026", lop);
      await setDoc(docRef, { hoTen, lop });
    } catch (err) {
      console.error("Lỗi khi ghi Firestore:", err);
    }

    setNewRow({ hoTen: "", lop: "" });
  };

  // Xuất Excel
  const handleExport = async () => {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("GVBoMon");

    worksheet.addRow(["Họ và Tên", "Lớp"]);
    rows.forEach((item) => worksheet.addRow([item.hoTen, item.lop]));

    const buffer = await workbook.xlsx.writeBuffer();
    saveAs(new Blob([buffer]), "DanhSachGVBoMon.xlsx");
  };

  // Bắt đầu sửa trực tiếp một ô trên hàng
  const startCellEdit = (rowIndex, field) => {
    const target = rows[rowIndex];
    if (!target) return;

    const rowKey = target.lop || `${rowIndex}`;
    const currentVal = target[field] || "";

    setEditingCell({
      rowIndex,
      rowKey,
      field,
      value: currentVal,
      originalValue: currentVal,
    });
  };

  // Hủy sửa ô hiện tại
  const cancelCellEdit = () => {
    setEditingCell(null);
  };

  // Lưu thay đổi trực tiếp của ô
  const commitCellEdit = async () => {
    if (!editingCell) return;

    const { rowIndex, field, value, originalValue } = editingCell;
    const trimmedValue = String(value ?? "").trim();
    const trimmedOriginal = String(originalValue ?? "").trim();

    setEditingCell(null);

    const currentRow = rows[rowIndex];
    if (!currentRow) return;

    if (!trimmedValue || trimmedValue === trimmedOriginal) {
      return;
    }

    const nextHoTen = field === "hoTen" ? trimmedValue : currentRow.hoTen.trim();
    const nextLop = field === "lop" ? trimmedValue : currentRow.lop.trim();
    const oldLop = currentRow.lop.trim();

    const isDuplicate = rows.some(
      (row, idx) =>
        idx !== rowIndex &&
        row.hoTen.trim().toLowerCase() === nextHoTen.toLowerCase() &&
        row.lop.trim().toLowerCase() === nextLop.toLowerCase()
    );

    if (isDuplicate) {
      console.warn("Giáo viên đã tồn tại cho lớp này.");
      return;
    }

    const nextList = [...rows];
    nextList[rowIndex] = {
      ...currentRow,
      hoTen: nextHoTen,
      lop: nextLop,
    };

    const finalRows = sortAndReindex(nextList);
    syncRows(finalRows);

    try {
      const newDocRef = doc(db, "GVCN_2025-2026", nextLop);
      await setDoc(newDocRef, { hoTen: nextHoTen, lop: nextLop });

      if (oldLop && oldLop !== nextLop) {
        const oldDocRef = doc(db, "GVCN_2025-2026", oldLop);
        await deleteDoc(oldDocRef);
      }
    } catch (err) {
      console.error("Lỗi khi cập nhật Firestore:", err);
    }
  };

  const handleDeleteRow = async (idx) => {
    const row = rows[idx];
    const confirmDelete = window.confirm(
      `Bạn có chắc muốn xóa giáo viên: ${row.hoTen} - Lớp ${row.lop}?`
    );

    if (!confirmDelete) return;

    try {
      const docRef = doc(db, "GVCN_2025-2026", row.lop);
      await deleteDoc(docRef);
    } catch (err) {
      console.error("❌ Lỗi khi xóa Firestore:", err);
    }

    const updatedRows = sortAndReindex(rows.filter((_, i) => i !== idx));
    syncRows(updatedRows);
  };

  const renderEditableCell = (row, idx, field, align = "left") => {
    const isEditingThisCell =
      editingCell && editingCell.rowIndex === idx && editingCell.field === field;

    return (
      <TableCell
        align={align}
        onClick={() => {
          if (!isEditingThisCell) startCellEdit(idx, field);
        }}
        sx={{
          cursor: "pointer",
          maxWidth: field === "hoTen" ? "240px" : "120px",
          px: 1,
          py: 0.5,
        }}
      >
        {isEditingThisCell ? (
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
            onBlur={commitCellEdit}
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
                textAlign: align,
                padding: "4px 6px",
                fontSize: "0.875rem",
              },
            }}
          />
        ) : (
          <Box
            component="span"
            sx={{
              display: "block",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
              px: 0.5,
              py: 0.5,
              borderRadius: 1,
              "&:hover": {
                bgcolor: "action.hover",
              },
            }}
          >
            {row[field]}
          </Box>
        )}
      </TableCell>
    );
  };

  return (
    <Box sx={{ px: { xs: 1, sm: 2 }, py: 4, bgcolor: "#e3f2fd", minHeight: "100vh" }}>
      <Card elevation={6} sx={{ maxWidth: 700, mx: "auto", borderRadius: 3, position: "relative" }}>
        <CardContent sx={{ p: { xs: 2, md: 3 } }}>
          <Box sx={{ position: "relative", mt: 1, mb: 4 }}>
            <Tooltip title="Nhập danh sách từ Excel">
              <IconButton
                color="primary"
                component="label"
                sx={{ position: "absolute", top: -14, left: -8, bgcolor: "#1976d2", color: "#fff", "&:hover": { bgcolor: "#115293" } }}
                size="small"
              >
                <UploadFileIcon />
                <input
                  type="file"
                  hidden
                  onChange={async (e) => {
                    await handleFileUpload(e);
                    e.target.value = null;
                  }}
                />
              </IconButton>
            </Tooltip>

            <Typography
              variant="h5"
              align="center"
              fontWeight="bold"
              color="primary"
              gutterBottom
              sx={{ mt: 1 }}
            >
              GIÁO VIÊN CHỦ NHIỆM
            </Typography>
          </Box>

          {loading && (
            <Box sx={{ width: "50%", maxWidth: 200, mx: "auto", mb: 1 }}>
              <LinearProgress
                variant="determinate"
                value={progress}
                sx={{ height: 4, borderRadius: 3 }}
              />
              <Typography
                variant="caption"
                color="text.secondary"
                align="center"
                sx={{ mt: 0.5 }}
              >
                Đang cập nhật dữ liệu... ({progress}%)
              </Typography>
            </Box>
          )}

          <TableContainer component={Paper} sx={{ mt: 2 }}>
            <Table
              size="small"
              stickyHeader
              sx={{
                "& .MuiTableCell-root": {
                  fontSize: "0.95rem", // cỡ chữ nội dung các hàng (ví dụ 15px; có thể tăng lên "1rem" hoặc "1.05rem")
                },
                "& .MuiTableHead-root .MuiTableCell-root": {
                  fontSize: "0.875rem", // cỡ chữ tiêu đề cột (tùy chỉnh nếu muốn)
                },
              }}
            >
              <TableHead>
                <TableRow>
                  <TableCell align="center" sx={{ backgroundColor: "#1976d2", color: "#fff", fontWeight: "bold", textTransform: "uppercase", width: "60px" }}>
                    STT
                  </TableCell>
                  <TableCell align="center" sx={{ backgroundColor: "#1976d2", color: "#fff", fontWeight: "bold", textTransform: "uppercase" }}>
                    Họ và Tên
                  </TableCell>
                  <TableCell align="center" sx={{ backgroundColor: "#1976d2", color: "#fff", fontWeight: "bold", textTransform: "uppercase" }}>
                    Lớp
                  </TableCell>
                  <TableCell
                    align="center"
                    sx={{
                      backgroundColor: "#1976d2",
                      color: "#fff",
                      fontWeight: "bold",
                      textTransform: "uppercase",
                      width: "70px",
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
                    key={row.lop || idx}
                    sx={{
                      "&:hover .action-icon": { opacity: 1 },
                      "&:hover": { backgroundColor: "#f5f5f5" },
                    }}
                  >
                    <TableCell align="center">{row.stt || idx + 1}</TableCell>

                    {renderEditableCell(row, idx, "hoTen", "left")}

                    {renderEditableCell(row, idx, "lop", "center")}

                    <TableCell align="center">
                      <Stack direction="row" spacing={1} justifyContent="center">
                        <Tooltip title="Xóa">
                          <IconButton
                            size="small"
                            onClick={() => handleDeleteRow(idx)}
                            className="action-icon"
                            sx={{
                              opacity: 0,
                              color: "#d32f2f",
                              "&:active": {
                                bgcolor: "rgba(211, 47, 47, 0.2)",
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
              onChange={(e) => setNewRow({ ...newRow, hoTen: e.target.value })}
              size="small"
              sx={{ flex: { xs: "1 1 100%", sm: 1 }, minWidth: { xs: "100%", sm: "auto" } }}
            />

            <Autocomplete
              freeSolo
              options={danhSachLop}
              value={newRow.lop}
              onChange={(event, newValue) => {
                setNewRow({ ...newRow, lop: newValue || "" });
              }}
              onInputChange={(event, newInputValue) => {
                setNewRow({ ...newRow, lop: newInputValue });
              }}
              size="small"
              sx={{ width: { xs: "100%", sm: 120 } }}
              renderInput={(params) => <TextField {...params} label="Lớp" />}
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