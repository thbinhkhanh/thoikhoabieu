
import React, { useState, useEffect, useRef } from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Link,
  Navigate,
  useNavigate,
} from "react-router-dom";

import {
  AppBar,
  Toolbar,
  Button,
  Box,
  Typography,
  Divider,
  IconButton,
  Menu,
  MenuItem,
  ListItemIcon,
  ListItemText,
} from "@mui/material";

import InfoIcon from "@mui/icons-material/Info";
import ScheduleIcon from "@mui/icons-material/Schedule";
import ListAltIcon from "@mui/icons-material/ListAlt";
import AssignmentIndIcon from "@mui/icons-material/AssignmentInd";
import PrintIcon from "@mui/icons-material/Print";
import SaveIcon from "@mui/icons-material/Save";
import SaveAsIcon from "@mui/icons-material/SaveAs";
import FolderOpenIcon from "@mui/icons-material/FolderOpen";
import FileDownloadIcon from "@mui/icons-material/FileDownload";
import DescriptionIcon from "@mui/icons-material/Description";
import NoteAddIcon from "@mui/icons-material/NoteAdd";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import AccountCircleIcon from "@mui/icons-material/AccountCircle";
import LockResetIcon from "@mui/icons-material/LockReset";
import LogoutIcon from "@mui/icons-material/Logout";

import AppsIcon from "@mui/icons-material/Apps";
import AdminPanelSettingsIcon from "@mui/icons-material/AdminPanelSettings";
import DashboardIcon from "@mui/icons-material/Dashboard";
import PersonIcon from "@mui/icons-material/Person";

// Firestore
import { doc, getDoc } from "firebase/firestore";
import { db } from "./firebase";

// Pages

import Tab1ThongTin from "./pages/Tab1ThongTin";
import Tab2LichSinhHoat from "./pages/Tab2LichSinhHoat";
import Tab3ThoiGianHoc from "./pages/Tab3ThoiGianHoc";
import Tab4MonHoc from "./pages/Tab4MonHoc";

import DanhSachGVCN from "./pages/DanhSachGVCN";
import DanhSachGVBM from "./pages/DanhSachGVBM";
import PhanCongLopGVBM from "./pages/PhanCongLopGVBM";

import XepTKB_GVCN from "./pages/XepTKB_GVCN";
import XepTKB_GVBM from "./pages/XepTKB_GVBM";

import InTKB_GVCN from "./pages/InTKB_GVCN";
import InTKB_GVBM from "./pages/InTKB_GVBM";
import HeThong from "./pages/HeThong";

import { GVCNProvider, useGVCN } from "./contexts/ContextGVCN";
import { GVBMProvider, useGVBM } from "./contexts/ContextGVBM";

import { TKB_GVBMProvider } from "./contexts/ContextTKB_GVBM";
import {
  ScheduleProvider,
  useSchedule,
} from "./contexts/ScheduleContext";

import {
  OpenFileProvider,
  useOpenFile,
} from "./contexts/OpenFileContext";

import { PrintTKBProvider } from "./contexts/PrintTKBContext";

import XepTKBToanTruong from "./pages/ToanTruongTKB";
import XepTKBTuDong from "./pages/ToanTruongTKB_TuDong";
import Login from "./pages/Login";

import FileOpenDialog from "./pages/FileOpenDialog";
import SaveDialog from "./pages/SaveDialog";

import { NewDocProvider } from "./contexts/NewDocContext";
import { useNewDoc } from "./contexts/NewDocContext";

import { useSaveAutoTkb } from "./hooks/useSaveAutoTkb";
import LinearProgress from "@mui/material/LinearProgress";

// Dialog đổi mật khẩu
import ChangePasswordDialog from "./dialogs/ChangePasswordDialog";

// =======================
// MÀU CÁC NÚT LỆNH
// =======================

const commandColors = {
  "Thông tin chung": "#1976d2",
  "Lịch sinh hoạt CM": "#0288d1",
  "Thời gian học": "#039be5",
  "Danh sách môn học": "#03a9f4",
  "GV chủ nhiệm": "#f57c00",
  "GV bộ môn": "#ff9800",
  "Toàn trường": "#ff9800",
  "Xếp tự động": "#9c27b0",
  "Lưu": "#000000",
  "In cá nhân": "#000000",
  "In toàn trường": "#000000",
  "Mới": "#1976d2",
};

// =======================
// RIBBON TABS
// =======================

const ribbonTabs = [
  {
    label: "Hệ thống",
    icon: <InfoIcon />,
    defaultCommand: "Thông tin chung",
    commands: [
      {
        label: "Thông tin chung",
        icon: <InfoIcon />,
        path: "/hethong/thong-tin",
      },
      {
        label: "Lịch sinh hoạt CM",
        icon: <ScheduleIcon />,
        path: "/hethong/lich-sinh-hoat",
      },
      {
        label: "Thời gian học",
        icon: <ListAltIcon />,
        path: "/hethong/thoi-gian-hoc",
      },
      {
        label: "Danh sách môn học",
        icon: <ListAltIcon />,
        path: "/hethong/danh-sach-mon",
      },
    ],
  },
  {
    label: "Phân công",
    icon: <AssignmentIndIcon />,
    defaultCommand: "GV chủ nhiệm",
    commands: [
      { label: "Mở file", icon: <FolderOpenIcon />, path: null },
      {
        label: "GV chủ nhiệm",
        icon: <AssignmentIndIcon />,
        path: "/phan-cong/gvcn",
      },
      {
        label: "GV bộ môn",
        icon: <AssignmentIndIcon />,
        path: "/phan-cong/gvbm",
      },
    ],
  },
  {
    label: "Xếp TKB",
    icon: <ScheduleIcon />,
    defaultCommand: "GV chủ nhiệm",
    commands: [
      { label: "Mới", icon: <NoteAddIcon />, path: null },
      {
        label: "Mở file",
        icon: <FolderOpenIcon />,
        path: null,
        group: "Lưu nhóm",
      },
      {
        label: "Lưu",
        icon: <SaveIcon />,
        path: null,
        group: "Lưu nhóm",
      },
      {
        label: "Lưu...",
        icon: <SaveAsIcon />,
        path: null,
        group: "Lưu nhóm",
      },
      {
        label: "GV chủ nhiệm",
        icon: <ScheduleIcon />,
        path: "/thoikhoabieu/gvcn",
      },
      {
        label: "GV bộ môn",
        icon: <ScheduleIcon />,
        path: "/thoikhoabieu/gvbm",
      },
      {
        label: "Toàn trường",
        icon: <ScheduleIcon />,
        path: "/thoikhoabieu/toan-truong",
      },
      {
        label: "Xếp tự động",
        icon: <ScheduleIcon />,
        path: "/thoikhoabieu/tu-dong",
        group: "Xếp tự động",
      },
    ],
  },
  {
    label: "In TKB",
    icon: <PrintIcon />,
    defaultCommand: "GV chủ nhiệm",
    commands: [
      { label: "In", icon: <PrintIcon />, path: null },
      { label: "Tải về", icon: <FileDownloadIcon />, path: null },
      {
        label: "GV chủ nhiệm",
        icon: <DescriptionIcon />,
        path: "/inthoikhoabieu/gvcn",
      },
      {
        label: "GV bộ môn",
        icon: <DescriptionIcon />,
        path: "/inthoikhoabieu/gvbm",
      },
    ],
  },
];

// ============================================================
// APP CONTENT
// ============================================================

function AppContent({ user, onLogout }) {
  const navigate = useNavigate();

  const { openFileName, setOpenFileName } = useOpenFile();

  // GVCN
  const [gvcnPrintHandler, setGvcnPrintHandler] = useState(null);
  const [gvcnExportHandler, setGvcnExportHandler] = useState(null);

  // GVBM
  const [gvbmPrintHandler, setGvbmPrintHandler] = useState(null);
  const [gvbmExportHandler, setGvbmExportHandler] = useState(null);

  // Handler lưu
  const [gvcnSaveHandler, setGvcnSaveHandler] = useState(null);
  const [gvbmSaveHandler, setGvbmSaveHandler] = useState(null);
  const [gvbmSaveAsHandler, setGvbmSaveAsHandler] = useState(null);

  // Handler lưu Toàn Trường
  const [thuCongSaveHandler, setThuCongSaveHandler] = useState(null);
  const [thuCongSaveAsHandler, setThuCongSaveAsHandler] = useState(null);

  const [tuDongSaveHandler, setTuDongSaveHandler] = useState(null);
  const [tuDongSaveAsHandler, setTuDongSaveAsHandler] = useState(null);

  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [newDocName, setNewDocName] = useState("");
  const [saveMode, setSaveMode] = useState("save");

  const { tkbAllTeachers } = useSchedule();

  // Mở file
  const [openFileHandler, setOpenFileHandler] = useState(null);
  const [openFileDialog, setOpenFileDialog] = useState(false);

  const [toanTruongSaveHandler, setToanTruongSaveHandler] = useState(null);

  const gvcndata = useGVCN();
  const gvbmData = useGVBM();

  const [saveHandler, setSaveHandler] = useState(null);

  const { isNew, createNewDoc, resetNewDoc } = useNewDoc();
  const { resetSchedule } = useSchedule();
  const [refreshKey, setRefreshKey] = useState(0);
  const { setCurrentDocId } = useSchedule();

  

  const {
    saveAutoTkb,
    saving: autoSaving,
    saveProgress: autoSaveProgress,
  } = useSaveAutoTkb();

  const [autoScheduleProgress, setAutoScheduleProgress] = useState(0);

  const [activeTab, setActiveTab] = useState(
    localStorage.getItem("activeTab") || "Hệ thống"
  );

  const [activeCommand, setActiveCommand] = useState(
    localStorage.getItem("activeCommand") || ""
  );

  const [ribbonVisible, setRibbonVisible] = useState(true);

  // Tiến trình lưu
  const [saveProgress, setSaveProgress] = useState(0);
  const [isSaving, setIsSaving] = useState(false);

  // =======================
  // MENU TÀI KHOẢN
  // =======================

  const [accountAnchorEl, setAccountAnchorEl] = useState(null);
  const [openChangePassword, setOpenChangePassword] = useState(false);

  const accountMenuOpen = Boolean(accountAnchorEl);

  const handleAccountMenuOpen = (event) => {
    setAccountAnchorEl(event.currentTarget);
  };

  const handleAccountMenuClose = () => {
    setAccountAnchorEl(null);
  };

  const handleOpenChangePassword = () => {
    handleAccountMenuClose();
    setOpenChangePassword(true);
  };

  const handleAccountLogout = () => {
    handleAccountMenuClose();
    onLogout();
  };

  // Hàm giả lập tiến trình lưu
  const startSaveProgress = async () => {
    setIsSaving(true);
    setSaveProgress(0);

    for (let i = 0; i <= 100; i += 20) {
      await new Promise((res) => setTimeout(res, 150));
      setSaveProgress(i);
    }

    setIsSaving(false);
  };

  // Handler upload từ DanhSachGVCN
  const [fileUploadHandler, setFileUploadHandler] = useState(null);

  // Ref cho input file ẩn
  const fileInputRef = useRef(null);

  // Lấy tên file đang mở từ Firestore
  useEffect(() => {
    const fetchOpenFile = async () => {
      try {
        const docRef = doc(db, "FILE_OPEN", "filename");
        const snap = await getDoc(docRef);

        if (snap.exists()) {
          const data = snap.data();
          setOpenFileName(data.filed || "");
        }
      } catch (err) {
        console.error("Lỗi khi lấy FILE_OPEN:", err);
      }
    };

    fetchOpenFile();
  }, [setOpenFileName]);

  // Lưu trạng thái vào localStorage
  useEffect(() => {
    localStorage.setItem("activeTab", activeTab);
  }, [activeTab]);

  useEffect(() => {
    localStorage.setItem("activeCommand", activeCommand);
  }, [activeCommand]);

  useEffect(() => {
    localStorage.setItem("ribbonVisible", ribbonVisible);
  }, [ribbonVisible]);

  const handleTabClick = (tab) => {
    setActiveTab(tab.label);

    const cmds = tab.commands || [];
    const keptCmd = cmds.find((c) => c.label === activeCommand);
    const defaultCmd = cmds.find(
      (c) => c.label === tab.defaultCommand
    );

    const cmdToUse = keptCmd || defaultCmd || cmds[0];

    if (cmdToUse) {
      setActiveCommand(cmdToUse.label);

      if (
        cmdToUse.path &&
        window.location.pathname !== cmdToUse.path
      ) {
        navigate(cmdToUse.path);
      }
    }
  };

  // Mở file
  const handleFileOpen = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    } else {
      console.warn("fileInputRef chưa sẵn sàng");
    }
  };

  const [shouldAutoPrint, setShouldAutoPrint] = useState(false);

  // Mở file mặc định
  useEffect(() => {
    if (!openFileHandler) {
      setOpenFileHandler(() => () => {
        alert(
          "⚠️ Chức năng mở file chỉ khả dụng trong trang Toàn trường."
        );
      });
    }
  }, [openFileHandler]);

  const handleCommandClick = async (cmd) => {
    setActiveCommand(cmd.label);

    if (cmd.label === "Mới") {
      const confirmReset = window.confirm(
        "⚠️ Bạn có chắc muốn tạo TKB mới?"
      );

      if (!confirmReset) return;

      resetSchedule({});

      gvcndata.resetGVCN();

      setOpenFileName("TKB chưa lưu");

      createNewDoc();

      setRefreshKey((prev) => prev + 1);

      return;
    }

    if (cmd.label === "Mở file") {
      const currentPath = window.location.pathname;

      if (currentPath.startsWith("/phan-cong")) {
        if (handleFileOpen) {
          handleFileOpen();
        } else {
          alert("⚠️ Chức năng mở file từ máy tính chưa sẵn sàng.");
        }
        return;
      }

      if (currentPath.startsWith("/thoikhoabieu")) {
        setOpenFileDialog(true);
        return;
      }

      console.warn("⚠️ Mở file không được phép ở trang hiện tại");
      return;
    }

    // =====================
    // LƯU...
    // =====================

    if (cmd.label === "Lưu...") {
      const currentPath = window.location.pathname;

      if (currentPath === "/thoikhoabieu/gvbm") {
        setSaveMode("saveAsGVBM");
        setNewDocName("");
        setSaveDialogOpen(true);
        return;
      }

      if (currentPath === "/thoikhoabieu/gvcn") {
        setSaveMode("saveAsGVCN");
        setNewDocName("");
        setSaveDialogOpen(true);
        return;
      }

      if (currentPath === "/thoikhoabieu/toan-truong") {
        setSaveMode("saveAsToanTruong");
        setNewDocName("");
        setSaveDialogOpen(true);
        return;
      }

      if (currentPath === "/thoikhoabieu/tu-dong") {
        setSaveMode("saveAsTuDong");
        setNewDocName("");
        setSaveDialogOpen(true);
        return;
      }

      setSaveMode("saveAs");
      setNewDocName("");
      setSaveDialogOpen(true);
      return;
    }

    // =====================
    // LƯU
    // =====================

    if (cmd.label === "Lưu") {
      const currentPath = window.location.pathname;

      if (currentPath === "/thoikhoabieu/gvbm") {
        await gvbmSaveHandler?.();
        return;
      }

      if (currentPath === "/thoikhoabieu/gvcn") {
        await gvcnSaveHandler?.();
        return;
      }

      if (currentPath === "/thoikhoabieu/toan-truong") {
        await thuCongSaveHandler?.();
        return;
      }

      if (currentPath === "/thoikhoabieu/tu-dong") {
        if (openFileName === "TKB chưa lưu") {
          setNewDocName("");
          setSaveDialogOpen(true);
        } else {
          await tuDongSaveHandler?.();
        }
        return;
      }

      console.warn("⚠️ Không xác định được vị trí để lưu");
      return;
    }

    // =====================
    // IN
    // =====================

    if (cmd.label === "In") {
      if (window.location.pathname === "/inthoikhoabieu/gvbm") {
        if (gvbmPrintHandler) {
          try {
            gvbmPrintHandler();
          } catch (err) {
            console.error("❌ Lỗi khi in GVBM:", err);
          }
        } else {
          console.warn("⚠️ gvbmPrintHandler chưa sẵn sàng");
        }
        return;
      }

      if (window.location.pathname === "/inthoikhoabieu/gvcn") {
        if (gvcnPrintHandler) {
          try {
            gvcnPrintHandler();
          } catch (err) {
            console.error("❌ Lỗi khi in GVCN:", err);
          }
        } else {
          console.warn("⚠️ gvcnPrintHandler chưa sẵn sàng");
        }
        return;
      }

      setShouldAutoPrint(true);
      navigate("/inthoikhoabieu/gvbm");
      return;
    }

    // =====================
    // TẢI VỀ
    // =====================

    if (cmd.label === "Tải về") {
      if (window.location.pathname === "/inthoikhoabieu/gvbm") {
        if (gvbmExportHandler) {
          try {
            gvbmExportHandler();
          } catch (err) {
            console.error("❌ Lỗi khi tải về GVBM:", err);
          }
        } else {
          console.warn("⚠️ gvbmExportHandler chưa sẵn sàng");
        }
        return;
      }

      if (window.location.pathname === "/inthoikhoabieu/gvcn") {
        if (gvcnExportHandler) {
          try {
            gvcnExportHandler();
          } catch (err) {
            console.error("❌ Lỗi khi tải về GVCN:", err);
          }
        } else {
          console.warn("⚠️ gvcnExportHandler chưa sẵn sàng");
        }
        return;
      }

      setShouldAutoPrint(false);
      navigate("/inthoikhoabieu/gvbm");
      return;
    }

    if (cmd.path && window.location.pathname !== cmd.path) {
      navigate(cmd.path);
    }
  };

  // Điều hướng khi mount
  useEffect(() => {
    const tab =
      ribbonTabs.find((t) => t.label === activeTab) || ribbonTabs[0];

    if (!tab) return;

    let cmd = (tab.commands || []).find(
      (c) => c.label === activeCommand
    );

    if (!cmd) {
      cmd =
        (tab.commands || []).find(
          (c) => c.label === tab.defaultCommand
        ) || (tab.commands || [])[0];

      if (cmd) setActiveCommand(cmd.label);
    }

    if (cmd?.path && window.location.pathname !== cmd.path) {
      navigate(cmd.path, { replace: true });
    }
  }, []);

  return (
    <>
      {/* Input file ẩn */}
      <input
        type="file"
        ref={fileInputRef}
        style={{ display: "none" }}
        onChange={(e) => {
          if (fileUploadHandler) fileUploadHandler(e);
          e.target.value = null;
        }}
      />

      {/* Thanh menu chính */}      
      <AppBar
        position="fixed"
        sx={{ background: "#1976d2", height: "50px" }}
      >
        <Toolbar
          sx={{
            minHeight: { xs: 30, sm: 50 },
            display: "flex",
            alignItems: "center",
            px: 1,
            mt: { xs: 1, sm: 0 },
          }}
        >
          <Box
            component="img"
            src="/Logo.png"
            alt="Logo"
            sx={{
              height: "30px",
              cursor: "pointer",
              ml: { xs: 0.2, sm: -2 },
              mt: { xs: -0.7, sm: -2 },
              mb: { xs: 0, sm: -2 },
              mr: { xs: 0, sm: -2 },
            }}
          />

          {/* Menu tabs */}
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 0.75,
              ml: { xs: 1, sm: 3 },
              overflowX: "auto",
              whiteSpace: "nowrap",
              scrollbarWidth: "none",
              "&::-webkit-scrollbar": { display: "none" },
            }}
          >
            {ribbonTabs.map((tab) => {
              const selected = activeTab === tab.label;

              return (
                <Button
                  key={tab.label}
                  startIcon={React.cloneElement(tab.icon, {
                    sx: { fontSize: 19 },
                  })}
                  sx={{
                    flexShrink: 0,
                    minHeight: 36,
                    px: { xs: 1.25, sm: 1.75 },
                    borderRadius: 2,
                    color: "#fff",
                    textTransform: "none",
                    fontSize: { xs: "0.78rem", sm: "0.86rem" },
                    fontWeight: selected ? 800 : 600,
                    bgcolor: selected
                      ? "rgba(255,255,255,0.2)"
                      : "transparent",
                    border: selected
                      ? "1px solid rgba(255,255,255,0.35)"
                      : "1px solid transparent",
                    transition: "all 0.2s ease",
                    "&:hover": {
                      bgcolor: "rgba(255,255,255,0.16)",
                    },
                    "& .MuiButton-startIcon": {
                      mr: 0.75,
                    },
                  }}
                  onClick={() => handleTabClick(tab)}
                >
                  {tab.label}
                </Button>
              );
            })}
          </Box>

          <Box
            sx={{
              flexGrow: 1,
              display: { xs: "none", sm: "flex" },
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            {openFileName && (
              <Typography
                variant="subtitle2"
                sx={{ color: "#ffeb3b" }}
              >
                📂 {openFileName}
              </Typography>
            )}
          </Box>

          {/* TÊN ĐĂNG NHẬP VÀ MENU TÀI KHOẢN */}
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 0.8,
              ml: 1,
              flexShrink: 0,
            }}
          >
            {/* Tên đăng nhập */}
            <Typography
              sx={{
                display: { xs: "none", sm: "block" },
                color: "#fff",
                fontSize: { xs: "0.85rem", sm: "1rem" },
                fontWeight: 700,
                whiteSpace: "nowrap",
              }}
            >
              {user?.role === "admin" ? "Admin" : "TH Bình Khánh"}
            </Typography>

            {/* Icon phân biệt Admin / User */}
            <Box
              sx={{
                width: 25,
                height: 25,
                borderRadius: "50%",
                bgcolor: user?.role === "admin" ? "#fff0bd" : "#ffffff",
                color: user?.role === "admin" ? "#b45b00" : "#1976d2",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
              title={user?.role === "admin" ? "Quản trị viên" : "Người dùng"}
            >
              {user?.role === "admin" ? (
                <AdminPanelSettingsIcon sx={{ fontSize: 20 }} />
              ) : (
                <PersonIcon sx={{ fontSize: 20 }} />
              )}
            </Box>

            {/* Icon 9 ô vuông mở menu */}
            <IconButton
              onClick={handleAccountMenuOpen}
              title="Mở menu tài khoản"
              sx={{
                color: "#fff",
                width: 36,
                height: 36,
                p: 0,
                "&:hover": {
                  bgcolor: "rgba(255,255,255,0.15)",
                },
              }}
            >
              <AppsIcon sx={{ fontSize: 30 }} />
            </IconButton>
          </Box>

          {/* MENU TÀI KHOẢN */}
          <Menu
            anchorEl={accountAnchorEl}
            open={Boolean(accountAnchorEl)}
            onClose={handleAccountMenuClose}
            anchorOrigin={{
              vertical: "bottom",
              horizontal: "right",
            }}
            transformOrigin={{
              vertical: "top",
              horizontal: "right",
            }}
            PaperProps={{
              sx: {
                mt: 0.5,
                width: 220,
                borderRadius: 2,
                overflow: "hidden",
                boxShadow: "0 6px 20px rgba(0,0,0,0.14)",
              },
            }}
          >
            <Box sx={{ px: 2, py: 1.2 }}>
              <Typography
                sx={{
                  color: "#1976d2",
                  fontSize: 15,
                  fontWeight: 600,
                }}
              >
                TÀI KHOẢN
              </Typography>
            </Box>

            <Divider />

            <MenuItem
              onClick={handleOpenChangePassword}
              sx={{ minHeight: 40, px: 2 }}
            >
              <ListItemIcon sx={{ minWidth: 34 }}>
                <LockResetIcon
                  sx={{ fontSize: 19, color: "#1976d2" }}
                />
              </ListItemIcon>
              <ListItemText
                primary="Đổi mật khẩu"
                primaryTypographyProps={{ fontSize: 13.5 }}
              />
            </MenuItem>

            <Divider />

            <MenuItem
              onClick={handleAccountLogout}
              sx={{ minHeight: 40, px: 2 }}
            >
              <ListItemIcon sx={{ minWidth: 34 }}>
                <LogoutIcon
                  sx={{ fontSize: 19, color: "#e53935" }}
                />
              </ListItemIcon>
              <ListItemText
                primary="Đăng xuất"
                primaryTypographyProps={{ fontSize: 13.5 }}
              />
            </MenuItem>
          </Menu>

          {/* THU GỌN / MỞ RỘNG RIBBON */}
          {/*<Button
            sx={{
              color: "#fff",
              minWidth: 36,
              width: 36,
              height: 36,
              borderRadius: 2,
              p: 0,
              "&:hover": {
                bgcolor: "rgba(255,255,255,0.15)",
              },
            }}
            onClick={() => setRibbonVisible(!ribbonVisible)}
          >
            {ribbonVisible ? (
              <ExpandLessIcon sx={{ fontSize: 27 }} />
            ) : (
              <ExpandMoreIcon sx={{ fontSize: 27 }} />
            )}
          </Button>*/}
        </Toolbar>
      </AppBar>


      {/* Ribbon */}
      {ribbonVisible && (
        <Box
          sx={{
            mt: "50px",
            bgcolor: "#fff",
            px: { xs: 0.75, sm: 1.5 },
            py: 0.5,
            display: "flex",
            alignItems: "center",
            gap: 2,
            borderBottom: "1px solid #e2eaf3",
            boxShadow: "0 3px 12px rgba(30,64,110,0.06)",
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            zIndex: (theme) => theme.zIndex.appBar - 1,
          }}
        >
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 0.75,
              overflowX: "auto",
              whiteSpace: "nowrap",
              scrollbarWidth: "thin",
              scrollbarColor: "#c5d5e8 transparent",
              "&::-webkit-scrollbar": { height: 4 },
              "&::-webkit-scrollbar-thumb": {
                bgcolor: "#c5d5e8",
                borderRadius: 5,
              },
            }}
          >
            {ribbonTabs
              .find((t) => t.label === activeTab)
              ?.commands.map((cmd) => {
                const selected = activeCommand === cmd.label;
                const isCommand = ["Lưu", "Lưu...", "Mở file", "Tải về", "In"].includes(cmd.label);

                return (
                  <React.Fragment key={cmd.label}>
                    {(cmd.label === "GV chủ nhiệm" || cmd.label === "Xếp tự động") && (
                      <Divider
                        orientation="vertical"
                        flexItem
                        sx={{
                          mx: 0.75,
                          borderColor: "#d5dfeb",
                          borderRightWidth: 1.5,
                        }}
                      />
                    )}

                    <Button
                      type="button"
                      onClick={() => handleCommandClick(cmd)}
                      sx={{
                        flexShrink: 0,
                        minWidth: { xs: 60, sm: 68 },
                        minHeight: 48,
                        px: 0.75,
                        py: 0.25,
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 0.25,
                        borderRadius: 1.5,
                        textTransform: "none",
                        color: selected
                          ? "#1769aa"
                          : isCommand
                          ? "#1976d2"
                          : commandColors[cmd.label] || "#40546b",
                        bgcolor: selected ? "#e8f2ff" : "transparent",
                        border: selected
                          ? "1px solid #c8def8"
                          : "1px solid transparent",
                        transition: "all 0.18s ease",
                        "&:hover": {
                          bgcolor: "#f0f6fd",
                          borderColor: "#d5e5f7",
                        },
                      }}
                    >
                      {cmd.icon &&
                        React.cloneElement(cmd.icon, {
                          sx: {
                            fontSize: 22,
                            color: "inherit",
                          },
                        })}

                      <Typography
                        sx={{
                          fontSize: { xs: "0.65rem", sm: "0.7rem" },
                          fontWeight: selected ? 800 : 600,
                          lineHeight: 1.2,
                          whiteSpace: "nowrap",
                        }}
                      >
                        {cmd.label}
                      </Typography>
                    </Button>
                  </React.Fragment>
                );
              })}
          </Box>

          {isSaving && (
            <Box
              sx={{
                flexGrow: 1,
                minWidth: 110,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                py: 0.5,
              }}
            >
              <Box sx={{ width: "100%", maxWidth: 180, height: 4 }}>
                <LinearProgress
                  variant="determinate"
                  value={saveProgress}
                  sx={{
                    height: 4,
                    borderRadius: 5,
                    bgcolor: "#dceafa",
                    "& .MuiLinearProgress-bar": {
                      bgcolor: "#1976d2",
                      borderRadius: 5,
                    },
                  }}
                />
              </Box>

              <Typography
                sx={{
                  mt: 0.5,
                  fontSize: "0.7rem",
                  color: "#1769aa",
                  fontWeight: 700,
                }}
              >
                Đang lưu... ({saveProgress}%)
              </Typography>
            </Box>
          )}
        </Box>
      )}

      {/* Hộp thoại mở file */}
      <FileOpenDialog
        open={openFileDialog}
        onClose={() => setOpenFileDialog(false)}
      />

      {/* DIALOG ĐỔI MẬT KHẨU */}
      <ChangePasswordDialog
        open={openChangePassword}
        onClose={() => setOpenChangePassword(false)}
        username={user?.username}
      />

      <Box
        sx={{
          pt: ribbonVisible ? "90px" : "50px",
          px: 2,
        }}
      >
        <Routes>
          <Route
            path="/"
            element={
              <Navigate
                to="/thoikhoabieu/toan-truong"
                replace
              />
            }
          />

          

          <Route
            path="/hethong/thong-tin"
            element={<Tab1ThongTin />}
          />

          <Route
            path="/hethong/lich-sinh-hoat"
            element={<Tab2LichSinhHoat />}
          />

          <Route
            path="/hethong/thoi-gian-hoc"
            element={<Tab3ThoiGianHoc />}
          />

          <Route
            path="/hethong/danh-sach-mon"
            element={<Tab4MonHoc />}
          />

          <Route
            path="/phan-cong/gvcn"
            element={
              <DanhSachGVCN
                setUploadHandler={setFileUploadHandler}
              />
            }
          />

          <Route
            path="/phan-cong/gvbm"
            element={
              <DanhSachGVBM
                setUploadHandler={setFileUploadHandler}
              />
            }
          />

          <Route
            path="/thoikhoabieu/gvcn"
            element={
              <XepTKB_GVCN
                key={refreshKey}
                setSaveHandler={setGvcnSaveHandler}
              />
            }
          />

          <Route
            path="/thoikhoabieu/gvbm"
            element={
              <XepTKB_GVBM
                key={refreshKey}
                user={user}
                setSaveHandler={setGvbmSaveHandler}
                setSaveAsHandler={setGvbmSaveAsHandler}
                setSaving={setIsSaving}
                setProgress={setSaveProgress}
              />
            }
          />

          {/* XepTKBToanTruong */}
          <Route
            path="/thoikhoabieu/toan-truong"
            element={
              <XepTKBToanTruong
                key={refreshKey}
                onOpenFile={setOpenFileHandler}
                setThuCongSaveHandler={setThuCongSaveHandler}
                setThuCongSaveAsHandler={setThuCongSaveAsHandler}
              />
            }
          />

          {/* ToanTruongTKB_TuDong */}
          <Route
            path="/thoikhoabieu/tu-dong"
            element={
              <XepTKBTuDong
                key={refreshKey}
                setOpenFileHandler={setOpenFileHandler}
                setTuDongSaveHandler={setTuDongSaveHandler}
                setTuDongSaveAsHandler={setTuDongSaveAsHandler}
              />
            }
          />

          <Route
            path="/inthoikhoabieu/gvbm"
            element={
              <InTKB_GVBM
                setPrintHandler={setGvbmPrintHandler}
                setExportHandler={setGvbmExportHandler}
              />
            }
          />

          <Route
            path="/inthoikhoabieu/gvcn"
            element={
              <InTKB_GVCN
                setPrintHandler={setGvcnPrintHandler}
                setExportHandler={setGvcnExportHandler}
              />
            }
          />

          <Route
            path="/phan-cong-lop-gvbm/:gvbmId"
            element={<PhanCongLopGVBM />}
          />

          <Route path="/hethong" element={<HeThong />} />
        </Routes>

        {/* SaveDialog */}
        <SaveDialog
          docName={newDocName}
          setDocName={setNewDocName}
          open={saveDialogOpen}
          onClose={() => setSaveDialogOpen(false)}
          saveMode={saveMode}
          saving={isSaving}
          progress={saveProgress}
          handlers={{
            saveAsGVCN: gvcnSaveHandler,
            saveGVBM: gvbmSaveHandler,
            saveAsGVBM: gvbmSaveAsHandler,
            saveAsToanTruong: thuCongSaveAsHandler,
            saveAsTuDong: tuDongSaveAsHandler,
            saveAsTuDongChinhThuc: tuDongSaveAsHandler,
          }}
        />
      </Box>
    </>
  );
}

// ============================================================
// APP
// ============================================================

// ============================================================
// APP
// ============================================================

export default function App() {
  // Khôi phục đăng nhập từ localStorage khi mở ứng dụng hoặc F5
  const [user, setUser] = useState(() => {
    try {
      const savedUser = localStorage.getItem("tkb_user");

      if (!savedUser) return null;

      const profile = JSON.parse(savedUser);

      return profile?.username ? profile : null;
    } catch (error) {
      console.error("Lỗi đọc thông tin đăng nhập:", error);
      localStorage.removeItem("tkb_user");
      return null;
    }
  });

  // Đăng nhập
  const handleLogin = (profile) => {
    localStorage.setItem("tkb_user", JSON.stringify(profile));
    setUser(profile);
  };

  // Đăng xuất
  const handleLogout = () => {
    localStorage.removeItem("tkb_user");
    setUser(null);
  };

  return (
    <Router>
      <Routes>
        {/* Trang đăng nhập */}
        <Route
          path="/login"
          element={
            user?.username ? (
              <Navigate
                to="/thoikhoabieu/toan-truong"
                replace
              />
            ) : (
              <Login onLogin={handleLogin} />
            )
          }
        />

        {/* Các trang TKB cần đăng nhập */}
        <Route
          path="/*"
          element={
            user?.username ? (
              <OpenFileProvider>
                <NewDocProvider>
                  <ScheduleProvider>
                    <GVCNProvider>
                      <GVBMProvider>
                        <TKB_GVBMProvider>
                          <AppWithPrintContext
                            user={user}
                            onLogout={handleLogout}
                          />
                        </TKB_GVBMProvider>
                      </GVBMProvider>
                    </GVCNProvider>
                  </ScheduleProvider>
                </NewDocProvider>
              </OpenFileProvider>
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
      </Routes>
    </Router>
  );
}

// ============================================================
// COMPONENT LẤY CONTEXT VÀ TRUYỀN VÀO PrintTKBProvider
// ============================================================

function AppWithPrintContext({ user, onLogout }) {
  const gvcndata = useGVCN();
  const gvbmData = useGVBM();

  return (
    <PrintTKBProvider
      gvcndata={{
        contextRows: gvcndata.contextRows,
        allSchedules: gvcndata.allSchedules,
        currentDocId: gvcndata.currentDocId,
        tkbAllTeachers: gvcndata.tkbAllTeachers,
      }}
      gvbmData={{
        contextRows: gvbmData.contextRows,
        allSchedules: gvbmData.allSchedules,
        currentDocId: gvbmData.currentDocId,
        tkbAllTeachers: gvbmData.tkbAllTeachers,
      }}
    >
      <AppContent user={user} onLogout={onLogout} />
    </PrintTKBProvider>
  );
}
