
import React, { useEffect, useState, useRef } from "react";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  Typography,
  CircularProgress,
  Box,
  IconButton,
} from "@mui/material";

import CloseIcon from "@mui/icons-material/Close";

import { db } from "../firebase";
import { collection, getDocs } from "firebase/firestore";
import { useSaveAsTkbAllTeachers } from "../utils/saveAsTkbAllTeachers";

// Cache dùng chung với FileOpenDialog
const FILE_CACHE_KEY = "tkb_file_names_cache_v1";

// Đọc cache tên file
const getFileCache = () => {
  try {
    const cached = localStorage.getItem(FILE_CACHE_KEY);

    if (!cached) return [];

    const parsed = JSON.parse(cached);

    if (!Array.isArray(parsed)) return [];

    const validFiles = parsed
      .filter(
        (item) =>
          item &&
          typeof item.id === "string" &&
          item.id.trim() !== ""
      )
      .map((item) => ({
        id: item.id.trim(),
      }));

    return Array.from(
      new Map(validFiles.map((file) => [file.id, file])).values()
    );
  } catch (error) {
    console.error("Lỗi đọc cache tên file TKB:", error);
    return [];
  }
};

// Lưu cache tên file
const setFileCache = (files) => {
  try {
    const validFiles = files
      .filter(
        (file) =>
          file &&
          typeof file.id === "string" &&
          file.id.trim() !== ""
      )
      .map((file) => ({
        id: file.id.trim(),
      }));

    const uniqueFiles = Array.from(
      new Map(validFiles.map((file) => [file.id, file])).values()
    );

    localStorage.setItem(
      FILE_CACHE_KEY,
      JSON.stringify(uniqueFiles)
    );
  } catch (error) {
    console.error("Lỗi lưu cache tên file TKB:", error);
  }
};

export default function SaveDialog({
  open,
  onClose,
  saveMode,
  docName,
  setDocName,
  handlers,
}) {
  const [files, setFiles] = useState(() => getFileCache());
  const [loadingFiles, setLoadingFiles] = useState(false);

  const { saveAsTkbAllTeachers } = useSaveAsTkbAllTeachers();
  const inputRef = useRef(null);

  // Tải danh sách file từ Firestore và cập nhật cache
  useEffect(() => {
    if (!open) return;

    let active = true;

    // Hiển thị cache ngay khi mở dialog
    setFiles(getFileCache());

    const fetchFiles = async () => {
      setLoadingFiles(true);

      try {
        const querySnap = await getDocs(
          collection(db, "TKB_GVBM")
        );

        const freshFiles = querySnap.docs.map((item) => ({
          id: item.id,
        }));

        if (active) {
          setFiles(freshFiles);
          setFileCache(freshFiles);
        }
      } catch (error) {
        console.error(
          "❌ Lỗi khi tải danh sách file:",
          error
        );
      } finally {
        if (active) {
          setLoadingFiles(false);
        }
      }
    };

    fetchFiles();

    return () => {
      active = false;
    };
  }, [open]);

  // Focus ô nhập tên
  useEffect(() => {
    if (open && inputRef.current) {
      inputRef.current.focus();
    }
  }, [open]);

  // Xử lý lưu
  const handleSave = () => {
    if (!docName.trim()) return;

    const safeDocId = docName.trim().replace(/\//g, "-");

    // Chỉ cập nhật cache khi Lưu với tên mới
    const isSaveAs = saveMode !== "save";

    if (isSaveAs) {
      const currentFiles = getFileCache();

      // Đưa tên file mới lên đầu, không tạo tên trùng
      const updatedFiles = [
        { id: safeDocId },
        ...currentFiles.filter(
          (file) => file.id !== safeDocId
        ),
      ];

      // Cập nhật localStorage và giao diện
      setFileCache(updatedFiles);
      setFiles(updatedFiles);
    }

    // Đóng Dialog ngay
    onClose();

    try {
      let savePromise;

      switch (saveMode) {
        case "saveAsGVCN":
          savePromise = handlers?.saveAsGVCN?.(safeDocId);
          break;

        case "saveAsGVBM":
          savePromise = handlers?.saveAsGVBM?.(safeDocId);
          break;

        case "saveAsToanTruong":
          savePromise = handlers?.saveAsToanTruong?.(safeDocId);
          break;

        case "saveAsTuDong":
          savePromise = handlers?.saveAsTuDong?.(safeDocId);
          break;

        default:
          savePromise = saveAsTkbAllTeachers(safeDocId);
          break;
      }

      Promise.resolve(savePromise).catch((error) => {
        console.error("❌ Lỗi khi lưu:", error);
      });
    } catch (error) {
      console.error("❌ Lỗi khi lưu:", error);
    }
  };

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
          height: "auto",
          maxHeight: "80vh",
          display: "flex",
          flexDirection: "column",
        },
      }}
    >
      <DialogTitle
        sx={{
          background: "linear-gradient(90deg, #2b579a, #4f8dd8)",
          color: "white",
          fontWeight: "bold",
          fontSize: "1rem",
          py: 1.2,
          px: 2.5,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexShrink: 0,
        }}
      >
        <Typography
          component="span"
          sx={{
            fontWeight: "bold",
            fontSize: "1rem",
          }}
        >
          {saveMode === "save"
            ? "💾 Lưu"
            : "💾 Lưu với tên mới"}
        </Typography>

        <IconButton
          onClick={onClose}
          size="small"
          aria-label="Đóng"
          sx={{
            color: "#fff",
            "&:hover": {
              bgcolor: "rgba(255,255,255,0.2)",
            },
          }}
        >
          <CloseIcon fontSize="small" />
        </IconButton>
      </DialogTitle>

      <DialogContent
        sx={{
          mt: 1.5,
          overflowY: "auto",
          flex: "1 1 auto",
          minHeight: 0,
        }}
      >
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
            height: 180,
            minHeight: 60,
            overflowY: "auto",
            border: "1px solid #e0e0e0",
            borderRadius: 2,
            mb: 2,
          }}
        >
          {files.length > 0 ? (
            files.map((f) => (
              <ListItem key={f.id} disablePadding>
                <ListItemButton
                  onClick={() => setDocName(f.id)}
                  selected={docName === f.id}
                  sx={{
                    "&.Mui-selected": {
                      bgcolor: "#e3f2fd",
                      "&:hover": {
                        bgcolor: "#bbdefb",
                      },
                    },
                  }}
                >
                  <ListItemText
                    primary={f.id}
                    primaryTypographyProps={{
                      fontSize: "0.9rem",
                    }}
                  />
                </ListItemButton>
              </ListItem>
            ))
          ) : loadingFiles ? (
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 1,
                py: 2,
              }}
            >
              <CircularProgress size={18} />
              <Typography
                variant="body2"
                color="text.secondary"
              >
                Đang tải danh sách file...
              </Typography>
            </Box>
          ) : (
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
          autoFocus
          fullWidth
          margin="dense"
          size="small"
          variant="outlined"
          value={docName}
          onChange={(e) => setDocName(e.target.value)}
          label="Nhập tên TKB"
        />
      </DialogContent>

      <DialogActions
        sx={{
          justifyContent: "flex-end",
          gap: 1.5,
          px: 3,
          pb: 2,
          flexShrink: 0,
        }}
      >
        <Button
          variant="contained"
          disabled={!docName.trim()}
          onClick={handleSave}
        >
          Lưu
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
