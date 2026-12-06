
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

// Cache danh sách file dùng chung
let cachedFiles = null;
let loadingPromise = null;

const fetchTkbFiles = async () => {
  if (cachedFiles !== null) {
    return cachedFiles;
  }

  if (!loadingPromise) {
    loadingPromise = getDocs(collection(db, "TKB_GVBM"))
      .then((querySnap) => {
        cachedFiles = querySnap.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));

        return cachedFiles;
      })
      .finally(() => {
        loadingPromise = null;
      });
  }

  return loadingPromise;
};

export default function SaveDialog({
  open,
  onClose,
  saveMode,
  docName,
  setDocName,
  handlers,
}) {
  const [files, setFiles] = useState(cachedFiles || []);
  const [loadingFiles, setLoadingFiles] = useState(false);

  const { saveAsTkbAllTeachers } = useSaveAsTkbAllTeachers();
  const inputRef = useRef(null);

  // Tải danh sách file: chỉ tải lần đầu
  useEffect(() => {
    if (!open || cachedFiles !== null) return;

    let active = true;

    const fetchFiles = async () => {
      setLoadingFiles(true);

      try {
        const result = await fetchTkbFiles();

        if (active) {
          setFiles(result);
        }
      } catch (error) {
        console.error("❌ Lỗi khi tải danh sách file:", error);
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

  // Sử dụng cache ngay khi mở Dialog
  useEffect(() => {
    if (open && cachedFiles !== null) {
      setFiles(cachedFiles);
    }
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
        }}
      >
        <Typography
          component="span"
          sx={{
            fontWeight: "bold",
            fontSize: "1rem",
          }}
        >
          {saveMode === "save" ? "💾 Lưu" : "💾 Lưu với tên mới"}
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
            maxHeight: 180,
            minHeight: 60,
            overflowY: "auto",
            border: "1px solid #e0e0e0",
            borderRadius: 2,
            mb: 2,
          }}
        >
          {loadingFiles ? (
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
              <Typography variant="body2" color="text.secondary">
                Đang tải danh sách file...
              </Typography>
            </Box>
          ) : files.length > 0 ? (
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
