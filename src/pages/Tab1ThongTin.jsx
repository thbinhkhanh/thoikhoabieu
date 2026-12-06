
import React, { useState, useEffect } from "react";
import {
  Box,
  Grid,
  TextField,
  MenuItem,
  Typography,
  LinearProgress,
  Paper,
  InputAdornment,
  Divider,
} from "@mui/material";
import {
  School,
  AccountBalance,
  CalendarMonth,
  EventAvailable,
} from "@mui/icons-material";
import {
  LocalizationProvider,
  DatePicker,
} from "@mui/x-date-pickers";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import dayjs from "dayjs";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { db } from "../firebase";

export default function Tab1ThongTin({ saving, progress }) {
  const [ubnd, setUbnd] = useState("");
  const [truong, setTruong] = useState("");
  const [namHoc, setNamHoc] = useState("");
  const [ngayApDung, setNgayApDung] = useState(null);

  // Lấy dữ liệu Firestore
  useEffect(() => {
    const fetchData = async () => {
      try {
        const docRef = doc(db, "THONGTIN", "INFO");
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
          const data = docSnap.data();

          setUbnd(data.ubnd || "");
          setTruong(data.truong || "");
          setNamHoc(data.namHoc || "");
          setNgayApDung(
            data.ngayApDung ? dayjs(data.ngayApDung) : null
          );
        }
      } catch (err) {
        console.error("Lỗi khi tải thông tin:", err);
      }
    };

    fetchData();
  }, []);

  // Tự động lưu từng trường
  const saveData = async (field, value) => {
    try {
      const docRef = doc(db, "THONGTIN", "INFO");

      let formattedValue = value;

      if (field === "ngayApDung") {
        formattedValue = value && dayjs(value).isValid()
          ? dayjs(value).format("YYYY/MM/DD")
          : "";
      }

      await updateDoc(docRef, {
        [field]: formattedValue,
      });
    } catch (err) {
      console.error(`Lỗi khi lưu ${field}:`, err);
    }
  };

  const fieldStyle = {
    "& .MuiOutlinedInput-root": {
      borderRadius: 2,
      backgroundColor: "#fff",
      minHeight: 48,
      "& fieldset": {
        borderColor: "#dce3ec",
      },
      "&:hover fieldset": {
        borderColor: "#1976d2",
      },
      "&.Mui-focused fieldset": {
        borderWidth: 1.5,
      },
    },
    "& .MuiInputLabel-root": {
      color: "#64748b",
    },
  };

  const FieldLabel = ({ icon: Icon, children }) => (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 1,
        mb: 1,
      }}
    >
      <Icon sx={{ fontSize: 19, color: "#1976d2" }} />
      <Typography
        sx={{
          fontSize: 13,
          fontWeight: 700,
          color: "#334155",
        }}
      >
        {children}
      </Typography>
    </Box>
  );

  
return (
  <Box
    sx={{
      width: "100%",
      maxWidth: "100vw",
      boxSizing: "border-box",
      minHeight: "calc(100vh - 140px)",
      overflowX: "clip",
      p: { xs: 1.5, sm: 2.5, md: 3 },
      bgcolor: "#f3f6fb",
      backgroundImage:
        "radial-gradient(circle at 5% 0%, rgba(59,130,246,0.07), transparent 28%), radial-gradient(circle at 95% 100%, rgba(14,165,233,0.06), transparent 30%)",
    }}
  >
    <Paper
      elevation={0}
      sx={{
        maxWidth: 600,
        mx: "auto",
        mt: { xs: 2, sm: 4 },
        border: "1px solid #e5eaf2",
        borderRadius: 4,
        overflow: "hidden",
        bgcolor: "#fff",
        boxShadow: "0 12px 40px rgba(30,64,110,0.07)",
      }}
    >
      {/* HEADER */}
      <Box
        sx={{
          px: { xs: 2.5, sm: 3.5 },
          py: 1.5, // Giảm chiều cao từ 24px xuống 12px mỗi phía
          display: "flex",
          alignItems: "center",
          gap: 2,
          color: "#fff",
          background:
            "linear-gradient(120deg, #123b70 0%, #1766b1 65%, #2695d5 100%)",
          position: "relative",
          overflow: "hidden",
        }}
      >
        <Box
          sx={{
            position: "absolute",
            width: 190,
            height: 190,
            borderRadius: "50%",
            bgcolor: "rgba(255,255,255,0.06)",
            right: -50,
            top: -110,
          }}
        />

        <Box
          sx={{
            width: 54,
            height: 54,
            flexShrink: 0,
            borderRadius: 3,
            bgcolor: "rgba(255,255,255,0.16)",
            border: "1px solid rgba(255,255,255,0.2)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            position: "relative",
          }}
        >
          <School sx={{ fontSize: 30, color: "#fff" }} />
        </Box>

        <Box sx={{ position: "relative" }}>
          <Typography
            sx={{
              fontSize: { xs: 17, sm: 21 },
              fontWeight: 800,
              letterSpacing: 0.6,
            }}
          >
            THÔNG TIN CHUNG
          </Typography>

          <Typography
            sx={{
              fontSize: 12.5,
              mt: 0.5,
              color: "rgba(255,255,255,0.82)",
              lineHeight: 1.6,
            }}
          >
            Thiết lập thông tin đơn vị và thời gian áp dụng thời khóa biểu
          </Typography>
        </Box>
      </Box>

      {/* FORM */}
      <Box sx={{ p: { xs: 2, sm: 3, md: 3.5 } }}>

        {/* NHÓM 1: ĐƠN VỊ */}
        <Box sx={{ mb: 3.5 }}>
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 1.25,
              mb: 2.5,
              pb: 1.5,
              borderBottom: "1px solid #e8eef6",
            }}
          >
            <Box
              sx={{
                width: 38,
                height: 38,
                borderRadius: 2,
                bgcolor: "#e7f1ff",
                color: "#1769c2",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <AccountBalance sx={{ fontSize: 22 }} />
            </Box>

            <Box>
              <Typography
                sx={{
                  fontSize: 14,
                  fontWeight: 800,
                  color: "#174b86",
                }}
              >
                THÔNG TIN ĐƠN VỊ
              </Typography>
              <Typography sx={{ fontSize: 11.5, color: "#8291a5" }}>
                Thông tin cơ quan quản lý và cơ sở giáo dục
              </Typography>
            </Box>
          </Box>

          <Grid container spacing={2.5}>
            <Grid item xs={12} md={6}>
              <FieldLabel icon={AccountBalance}>
                ỦY BAN NHÂN DÂN
              </FieldLabel>

              <TextField
                fullWidth
                placeholder="Nhập tên Ủy ban nhân dân..."
                value={ubnd}
                onChange={(e) => {
                  setUbnd(e.target.value);
                  saveData("ubnd", e.target.value);
                }}
                size="small"
                sx={fieldStyle}
              />
            </Grid>

            <Grid item xs={12} md={6}>
              <FieldLabel icon={School}>
                TRƯỜNG TIỂU HỌC
              </FieldLabel>

              <TextField
                fullWidth
                placeholder="Nhập tên trường..."
                value={truong}
                onChange={(e) => {
                  setTruong(e.target.value);
                  saveData("truong", e.target.value);
                }}
                size="small"
                sx={fieldStyle}
              />
            </Grid>
          </Grid>
        </Box>

        {/* NHÓM 2: NĂM HỌC */}
        <Box>
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 1.25,
              mb: 2.5,
              pb: 1.5,
              borderBottom: "1px solid #e8eef6",
            }}
          >
            <Box
              sx={{
                width: 38,
                height: 38,
                borderRadius: 2,
                bgcolor: "#e8f7ef",
                color: "#168653",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <CalendarMonth sx={{ fontSize: 22 }} />
            </Box>

            <Box>
              <Typography
                sx={{
                  fontSize: 14,
                  fontWeight: 800,
                  color: "#176b48",
                }}
              >
                THÔNG TIN NĂM HỌC
              </Typography>
              <Typography sx={{ fontSize: 11.5, color: "#8291a5" }}>
                Năm học và thời điểm bắt đầu áp dụng thời khóa biểu
              </Typography>
            </Box>
          </Box>

          <Grid container spacing={2.5}>
            <Grid item xs={12} md={6}>
              <FieldLabel icon={CalendarMonth}>
                NĂM HỌC
              </FieldLabel>

              <TextField
                select
                fullWidth
                value={namHoc}
                onChange={(e) => {
                  setNamHoc(e.target.value);
                  saveData("namHoc", e.target.value);
                }}
                size="small"
                sx={fieldStyle}
              >
                <MenuItem value="2025-2026">2025 - 2026</MenuItem>
                <MenuItem value="2026-2027">2026 - 2027</MenuItem>
                <MenuItem value="2027-2028">2027 - 2028</MenuItem>
              </TextField>
            </Grid>

            <Grid item xs={12} md={6}>
              <FieldLabel icon={EventAvailable}>
                NGÀY ÁP DỤNG THỜI KHÓA BIỂU
              </FieldLabel>

              <LocalizationProvider
                dateAdapter={AdapterDayjs}
                adapterLocale="vi"
              >
                <DatePicker
                  value={ngayApDung}
                  format="DD/MM/YYYY"
                  onChange={(newValue) => {
                    setNgayApDung(newValue);
                    saveData("ngayApDung", newValue);
                  }}
                  slotProps={{
                    textField: {
                      fullWidth: true,
                      size: "small",
                      placeholder: "Chọn ngày áp dụng",
                      sx: fieldStyle,
                    },
                  }}
                />
              </LocalizationProvider>
            </Grid>
          </Grid>
        </Box>

        {/* TRẠNG THÁI LƯU */}
        {saving ? (
          <Box
            sx={{
              mt: 3.5,
              p: 2,
              borderRadius: 3,
              bgcolor: "#f0f7ff",
              border: "1px solid #d9eaff",
            }}
          >
            <Box
              sx={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                mb: 1,
              }}
            >
              <Typography
                sx={{
                  fontSize: 12,
                  color: "#1769c2",
                  fontWeight: 700,
                }}
              >
                ĐANG LƯU DỮ LIỆU...
              </Typography>

              <Typography
                sx={{
                  fontSize: 12,
                  color: "#1769c2",
                  fontWeight: 800,
                }}
              >
                {progress}%
              </Typography>
            </Box>

            <LinearProgress
              variant="determinate"
              value={progress}
              sx={{
                height: 7,
                borderRadius: 10,
                bgcolor: "#dceafa",
                "& .MuiLinearProgress-bar": {
                  borderRadius: 10,
                  background:
                    "linear-gradient(90deg, #1976d2, #42a5f5)",
                },
              }}
            />
          </Box>
        ) : (
          <Box
            sx={{
              mt: 3.5,
              pt: 2,
              borderTop: "1px solid #edf1f6",
              display: "flex",
              justifyContent: "flex-end",
            }}
          >
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 0.8,
                color: "#8291a5",
              }}
            >
              <EventAvailable sx={{ fontSize: 16 }} />
              <Typography sx={{ fontSize: 11.5 }}>
                Thông tin được tự động lưu khi thay đổi
              </Typography>
            </Box>
          </Box>
        )}
      </Box>
    </Paper>
  </Box>
);

}
