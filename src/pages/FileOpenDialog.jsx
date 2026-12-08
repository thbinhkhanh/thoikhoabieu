
// src/pages/FileOpenDialog.jsx
import React, { useState, useEffect, useRef } from "react";

import { db } from "../firebase";

import {
  collection,
  getDocs,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
} from "firebase/firestore";

import { useSchedule } from "../contexts/ScheduleContext";
import { useOpenFile } from "../contexts/OpenFileContext";
import { useGVCN } from "../contexts/ContextGVCN";

import CloseIcon from "@mui/icons-material/Close";

import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  Typography,
  TextField,
  IconButton,
  Box,
} from "@mui/material";

// ======================================================
// CACHE DANH SÁCH TÊN FILE TKB
// ======================================================

// Key riêng của ứng dụng xếp thời khóa biểu
const FILE_CACHE_KEY = "tkb_file_names_cache_v1";

// Đọc cache
const getFileCache = () => {
  try {
    const cached = localStorage.getItem(FILE_CACHE_KEY);

    if (!cached) return [];

    const parsed = JSON.parse(cached);

    if (!Array.isArray(parsed)) return [];

    // Chỉ nhận các phần tử có id hợp lệ
    const validFiles = parsed
      .filter(
        (item) =>
          item &&
          typeof item.id === "string" &&
          item.id.trim() !== ""
      )
      .map((item) => ({ id: item.id.trim() }));

    // Loại bỏ tên file trùng nhau
    return Array.from(
      new Map(validFiles.map((file) => [file.id, file])).values()
    );
  } catch (error) {
    console.error("Lỗi đọc cache tên file TKB:", error);
    return [];
  }
};

// Lưu cache
const setFileCache = (files) => {
  try {
    const validFiles = files
      .filter(
        (file) =>
          file &&
          typeof file.id === "string" &&
          file.id.trim() !== ""
      )
      .map((file) => ({ id: file.id.trim() }));

    localStorage.setItem(
      FILE_CACHE_KEY,
      JSON.stringify(validFiles)
    );
  } catch (error) {
    console.error("Lỗi lưu cache tên file TKB:", error);
  }
};

// ======================================================
// COMPONENT
// ======================================================

export default function FileOpenDialog({ open, onClose }) {
  const {
    setTkbAllTeachers,
    setCurrentDocId,
    setIsFileOpen,
  } = useSchedule();

  const { setOpenFileName } = useOpenFile();

  const {
    contextSchedule,
    setContextSchedule,
    allSchedules,
    setAllSchedules,
  } = useGVCN();

  // Khởi tạo danh sách từ cache ngay lập tức
  const [files, setFiles] = useState(() => getFileCache());

  const [selectedFileId, setSelectedFileId] = useState("");

  const inputRef = useRef(null);

  // ======================================================
  // TẢI DANH SÁCH FILE
  // Hiển thị cache trước, cập nhật Firestore sau
  // ======================================================

  useEffect(() => {
    if (!open) return;

    let isMounted = true;

    // Hiển thị cache ngay khi mở hộp thoại
    const cachedFiles = getFileCache();
    setFiles(cachedFiles);

    const fetchFiles = async () => {
      try {
        const querySnap = await getDocs(
          collection(db, "TKB_GVBM")
        );

        const latestFiles = querySnap.docs.map((item) => ({
          id: item.id,
        }));

        if (!isMounted) return;

        // Cập nhật giao diện
        setFiles(latestFiles);

        // Cập nhật cache mới nhất
        setFileCache(latestFiles);

        // Nếu file đang chọn không còn tồn tại
        setSelectedFileId((prev) =>
          latestFiles.some((file) => file.id === prev)
            ? prev
            : ""
        );
      } catch (err) {
        console.error("❌ Lỗi khi tải danh sách file:", err);
      }
    };

    // Tải dữ liệu mới từ Firestore ở nền
    fetchFiles();

    return () => {
      isMounted = false;
    };
  }, [open]);

  // ======================================================
  // XÁC NHẬN MỞ FILE
  // ======================================================

  const handleConfirm = async () => {
    if (!selectedFileId) return;

    const fileId = selectedFileId;

    onClose();

    try {
      // --------------------------------------------------
      // 1. MỞ FILE TKB_GVCN
      // --------------------------------------------------

      const docRefGVCN = doc(
        db,
        "TKB_GVCN",
        fileId
      );

      const docSnapGVCN = await getDoc(docRefGVCN);

      let newContextSchedule = {};
      let newAllSchedules = {};

      if (docSnapGVCN.exists()) {
        const dataGVCN = docSnapGVCN.data();

        const scheduleData = dataGVCN.tkb || dataGVCN;

        for (const [lop, scheduleMap] of Object.entries(
          scheduleData
        )) {
          const scheduleObj = {
            SÁNG: {},
            CHIỀU: {},
          };

          ["SÁNG", "CHIỀU"].forEach((session) => {
            const sessionMap = scheduleMap[session];

            scheduleObj[session] =
              sessionMap instanceof Map
                ? Object.fromEntries(sessionMap)
                : sessionMap || {};
          });

          newContextSchedule[lop] = scheduleObj;
          newAllSchedules[lop] = scheduleObj;
        }

        setContextSchedule(newContextSchedule);
        setAllSchedules(newAllSchedules);
      } else {
        console.warn(
          `⚠️ File TKB_GVCN "${fileId}" không tồn tại, bỏ qua!`
        );
      }

      // --------------------------------------------------
      // 2. MỞ FILE TKB_GVBM
      // --------------------------------------------------

      const docRefGVBM = doc(
        db,
        "TKB_GVBM",
        fileId
      );

      const docSnapGVBM = await getDoc(docRefGVBM);

      if (docSnapGVBM.exists()) {
        const dataGVBM = docSnapGVBM.data();

        setTkbAllTeachers((prev) => ({
          ...prev,
          [fileId]: dataGVBM.tkb,
        }));

        setCurrentDocId(fileId);
      } else {
        console.warn(
          `⚠️ File TKB_GVBM "${fileId}" không tồn tại, bỏ qua!`
        );
      }

      // --------------------------------------------------
      // 3. LƯU TÊN FILE ĐANG MỞ
      // --------------------------------------------------

      await setDoc(
        doc(db, "FILE_OPEN", "filename"),
        { filed: fileId }
      );

      setOpenFileName(fileId);

    } catch (err) {
      console.error("❌ Lỗi mở file TKB:", err);
      alert("Không thể mở file TKB!");
    }
  };

  // ======================================================
  // XÓA FILE
  // ======================================================

  const handleDelete = async () => {
    if (!selectedFileId) return;

    const fileId = selectedFileId;

    const confirmDelete = window.confirm(
      `Bạn có chắc muốn xóa file "${fileId}" không?`
    );

    if (!confirmDelete) return;

    try {
      // Xóa ở TKB_GVBM
      await deleteDoc(
        doc(db, "TKB_GVBM", fileId)
      );

      // Xóa ở TKB_GVCN
      await deleteDoc(
        doc(db, "TKB_GVCN", fileId)
      );

      // Cập nhật giao diện
      const updatedFiles = files.filter(
        (file) => file.id !== fileId
      );

      setFiles(updatedFiles);

      // Cập nhật cache
      setFileCache(updatedFiles);

      // Xóa tên file đang chọn
      setSelectedFileId("");

      // Nếu đang xóa file vừa mở thì không tự ý thay đổi
      // trạng thái file đang mở ở các context khác.

    } catch (err) {
      console.error("❌ Lỗi xóa file:", err);
      alert("Không thể xóa file!");
    }
  };

  // ======================================================
  // GIAO DIỆN
  // ======================================================

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      PaperProps={{
        sx: {
          borderRadius: 3,
          boxShadow: 8,
        },
      }}
    >
      {/* TIÊU ĐỀ */}
      <DialogTitle
        sx={{
          background: "linear-gradient(90deg, #2b579a, #4f8dd8)",
          color: "white",
          fontWeight: "bold",
          fontSize: "1rem",
          py: 1,
          px: 2,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderTopLeftRadius: 12,
          borderTopRightRadius: 12,
        }}
      >
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1,
          }}
        >
          📂 Chọn file TKB
        </Box>

        <IconButton
          onClick={onClose}
          size="small"
          title="Đóng"
          sx={{
            color: "#fff",
            p: 0.5,
            "&:hover": {
              bgcolor: "rgba(255,255,255,0.2)",
            },
          }}
        >
          <CloseIcon sx={{ fontSize: 22 }} />
        </IconButton>
      </DialogTitle>

      {/* NỘI DUNG */}
      <DialogContent sx={{ mt: 1.5 }}>
        <Typography
          variant="subtitle2"
          sx={{
            mb: 1.5,
            color: "text.secondary",
          }}
        >
          Danh sách file có sẵn
        </Typography>

        <List
          dense
          sx={{
            maxHeight: 300,
            minHeight: 160,
            overflowY: "auto",
            border: "1px solid #e0e0e0",
            borderRadius: 2,
            mb: 2,
          }}
        >
          {files.map((f) => (
            <ListItem key={f.id} disablePadding>
              <ListItemButton
                selected={selectedFileId === f.id}
                onClick={() => {
                  setSelectedFileId(f.id);

                  setTimeout(() => {
                    inputRef.current?.focus();
                  }, 0);
                }}
              >
                <ListItemText primary={f.id} />
              </ListItemButton>
            </ListItem>
          ))}

          {files.length === 0 && (
            <Typography
              variant="body2"
              sx={{
                p: 1,
                color: "text.disabled",
                fontStyle: "italic",
              }}
            >
              (Chưa có file nào trong Firestore)
            </Typography>
          )}
        </List>

        <TextField
          inputRef={inputRef}
          fullWidth
          margin="dense"
          size="small"
          variant="outlined"
          value={selectedFileId}
          onChange={(e) =>
            setSelectedFileId(e.target.value)
          }
          label="Nhập tên TKB"
        />
      </DialogContent>

      {/* CÁC NÚT CHỨC NĂNG */}
      <DialogActions
        sx={{
          justifyContent: "flex-end",
          gap: 1.5,
          px: 3,
          pb: 2,
        }}
      >
        <Button
          variant="contained"
          onClick={handleConfirm}
          disabled={!selectedFileId}
        >
          Mở
        </Button>

        <Button
          variant="outlined"
          color="error"
          onClick={handleDelete}
          disabled={!selectedFileId}
        >
          Xóa
        </Button>

        <Button
          variant="outlined"
          onClick={onClose}
        >
          Hủy
        </Button>
      </DialogActions>
    </Dialog>
  );
}
