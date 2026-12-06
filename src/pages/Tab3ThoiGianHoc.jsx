import React, { useState, useEffect } from "react";
import {
  Box,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  TextField,
  MenuItem,
  Typography,
  LinearProgress,
  Card,
  CardContent,
  Grid
} from "@mui/material";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { db } from "../firebase"; // import db đúng đường dẫn của bạn
import AccessTimeRoundedIcon from "@mui/icons-material/AccessTimeRounded";
import WbSunnyRoundedIcon from "@mui/icons-material/WbSunnyRounded";
import WbTwilightRoundedIcon from "@mui/icons-material/WbTwilightRounded";
import CircularProgress from "@mui/material/CircularProgress";

export default function Tab3ThoiGianHoc() {
  const [localThoiGian, setLocalThoiGian] = useState({
    buoiSang: [
      { tiet: "Truy bài", gio: "" },
      { tiet: "Tiết 1", gio: "" },
      { tiet: "Tiết 2", gio: "" },
      { tiet: "Tiết 3", gio: "" },
      { tiet: "Tiết 4", gio: "" },
      { tiet: "Tiết 5", gio: "" },
      { tiet: "Ra chơi", gio: "" },
    ],
    buoiChieu: [
      { tiet: "Tiết 1", gio: "" },
      { tiet: "Tiết 2", gio: "" },
      { tiet: "Tiết 3", gio: "" },
      { tiet: "Tiết 4", gio: "" },
      { tiet: "Ra chơi", gio: "" },
    ]
  });

  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState(0);

  // Lấy dữ liệu từ Firebase
  useEffect(() => {
    const fetchData = async () => {
      try {
        const docRef = doc(db, "THOIGIANHOC", "thoiGian");
        const docSnap = await getDoc(docRef);

        const defaultBuoiSang = [
          { tiet: "Truy bài", gio: "" },
          { tiet: "Tiết 1", gio: "" },
          { tiet: "Tiết 2", gio: "" },
          { tiet: "Tiết 3", gio: "" },
          { tiet: "Tiết 4", gio: "" },
          { tiet: "Tiết 5", gio: "" },
          { tiet: "Ra chơi", gio: "" },
        ];

        const defaultBuoiChieu = [
          { tiet: "Tiết 1", gio: "" },
          { tiet: "Tiết 2", gio: "" },
          { tiet: "Tiết 3", gio: "" },
          { tiet: "Tiết 4", gio: "" },
          { tiet: "Ra chơi", gio: "" },
        ];

        const fillBuoi = (arr, defaultArr) => {
          const newArr = [...arr];
          for (let i = arr.length; i < defaultArr.length; i++) {
            newArr.push({ ...defaultArr[i] });
          }
          return newArr;
        };

        if (docSnap.exists()) {
          const data = docSnap.data();
          setLocalThoiGian({
            buoiSang: fillBuoi(data.buoiSang || [], defaultBuoiSang),
            buoiChieu: fillBuoi(data.buoiChieu || [], defaultBuoiChieu),
          });
        } else {
          console.warn("⚠️ Tab 3: Không có dữ liệu, dùng mặc định");
        }
      } catch (err) {
        console.error("❌ Lỗi khi fetch Tab 3:", err);
      }
    };

    fetchData();
  }, []);

  // Lưu trực tiếp ô thay đổi
  const saveData = async (buoi, idx, field, value) => {
    try {
      setSaving(true);
      setProgress(30);

      const updated = [...(localThoiGian[buoi] || [])];
      updated[idx][field] = value;
      const newState = { ...localThoiGian, [buoi]: updated };
      setLocalThoiGian(newState);

      const docRef = doc(db, "THOIGIANHOC", "thoiGian");
      await updateDoc(docRef, newState);

      setProgress(100);
    } catch (err) {
      console.error(`❌ Lỗi khi lưu ${field} của ${buoi}[${idx}]:`, err);
    } finally {
      setSaving(false);
      setProgress(0);
    }
  };

  const renderTable = (buoi, title, optionsTiet) => (
    <>
      <Typography variant="subtitle1" fontWeight="bold" sx={{ mb: 1, ml: 2 }}>
        {title}
      </Typography>
      <TableContainer component={Paper} sx={{ mb: 3 }}>
        <Table size="small" stickyHeader>
          <TableHead>
            <TableRow>
              <TableCell align="center" sx={{ width: "40%", backgroundColor: "#1976d2", color: "#fff", fontWeight: "bold" }}>
                TIẾT
              </TableCell>
              <TableCell align="center" sx={{ width: "60%", backgroundColor: "#1976d2", color: "#fff", fontWeight: "bold" }}>
                THỜI GIAN
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {(localThoiGian[buoi] || []).map((row, idx) => (
              <TableRow key={idx}>
                <TableCell align="center">
                  <TextField
                    select
                    size="small"
                    fullWidth
                    value={row.tiet || ""}
                    onChange={(e) => saveData(buoi, idx, "tiet", e.target.value)}
                  >
                    {optionsTiet.map(opt => <MenuItem key={opt} value={opt}>{opt}</MenuItem>)}
                  </TextField>
                </TableCell>
                <TableCell align="center">
                  <TextField
                    size="small"
                    fullWidth
                    value={row.gio || ""}
                    onChange={(e) => saveData(buoi, idx, "gio", e.target.value)}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </>
  );

  
return (
  <Box
    sx={{
      minHeight: "100vh",
      py: { xs: 2, sm: 4 },
      px: { xs: 1.5, sm: 3 },
      bgcolor: "#f3f6fb",
      backgroundImage:
        "radial-gradient(circle at 5% 0%, rgba(59,130,246,0.08), transparent 28%), radial-gradient(circle at 95% 100%, rgba(14,165,233,0.07), transparent 30%)",
    }}
  >
    <Card
      elevation={0}
      sx={{
        maxWidth:970,
        mx: "auto",
        borderRadius: 4,
        overflow: "hidden",
        bgcolor: "#fff",
        border: "1px solid #e5eaf2",
        boxShadow: "0 12px 40px rgba(30, 64, 110, 0.07)",
      }}
    >
      {/* HEADER */}
      <Box
        sx={{
          px: { xs: 2.5, sm: 4 },
          py: { xs: 1.5, sm: 2 },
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
            width: 210,
            height: 210,
            borderRadius: "50%",
            bgcolor: "rgba(255,255,255,0.06)",
            right: -55,
            top: -110,
          }}
        />

        <Box
          sx={{
            width: 54,
            height: 54,
            borderRadius: 3,
            bgcolor: "rgba(255,255,255,0.16)",
            border: "1px solid rgba(255,255,255,0.2)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
            position: "relative",
          }}
        >
          <AccessTimeRoundedIcon sx={{ fontSize: 30, color: "#fff" }} />
        </Box>

        <Box sx={{ position: "relative" }}>
          <Typography
            sx={{
              fontSize: { xs: 17, sm: 21 },
              fontWeight: 800,
              letterSpacing: 0.6,
            }}
          >
            THỜI GIAN HỌC
          </Typography>

          <Typography
            sx={{
              fontSize: 12.5,
              mt: 0.5,
              color: "rgba(255,255,255,0.82)",
              lineHeight: 1.6,
            }}
          >
            Thiết lập khung giờ truy bài, các tiết học và giờ ra chơi
          </Typography>
        </Box>
      </Box>

      {/* CONTENT */}
      <CardContent
        sx={{
          p: { xs: 2, sm: 3, md: 3.5 },
          "&:last-child": { pb: 3.5 },
        }}
      >
        <Grid
          container
          spacing={{ xs: 2.5, md: 3 }}
          alignItems="flex-start"
        >
          {/* BUỔI SÁNG */}
          <Grid item xs={12} md={6}>
            <Box
              sx={{
                height: "100%",
                p: { xs: 1.5, sm: 2.25 },
                borderRadius: 3,
                bgcolor: "#fbfdff",
                border: "1px solid #e2eaf5",
                transition: "all 0.2s ease",
                "&:hover": {
                  borderColor: "#b7d5f5",
                  boxShadow: "0 5px 18px rgba(37,99,235,0.06)",
                },
              }}
            >
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 1.25,
                  mb: 2,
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
                  <WbSunnyRoundedIcon />
                </Box>

                <Box>
                  <Typography
                    sx={{
                      fontWeight: 800,
                      fontSize: "0.95rem",
                      color: "#174b86",
                    }}
                  >
                    BUỔI SÁNG
                  </Typography>
                  <Typography
                    sx={{ fontSize: "0.72rem", color: "#8291a5" }}
                  >
                    Khung giờ học buổi sáng
                  </Typography>
                </Box>
              </Box>

              {renderTable(
                "buoiSang",
                "BUỔI SÁNG",
                ["Truy bài", "Tiết 1", "Tiết 2", "Tiết 3", "Tiết 4", "Tiết 5", "Ra chơi"]
              )}
            </Box>
          </Grid>

          {/* BUỔI CHIỀU */}
          <Grid item xs={12} md={6}>
            <Box
              sx={{
                height: "100%",
                p: { xs: 1.5, sm: 2.25 },
                borderRadius: 3,
                bgcolor: "#fffdfb",
                border: "1px solid #f0e8dd",
                transition: "all 0.2s ease",
                "&:hover": {
                  borderColor: "#f1d1a9",
                  boxShadow: "0 5px 18px rgba(234,146,52,0.06)",
                },
              }}
            >
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 1.25,
                  mb: 2,
                  pb: 1.5,
                  borderBottom: "1px solid #f1e9df",
                }}
              >
                <Box
                  sx={{
                    width: 38,
                    height: 38,
                    borderRadius: 2,
                    bgcolor: "#fff0df",
                    color: "#df8928",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <WbTwilightRoundedIcon />
                </Box>

                <Box>
                  <Typography
                    sx={{
                      fontWeight: 800,
                      fontSize: "0.95rem",
                      color: "#a9651e",
                    }}
                  >
                    BUỔI CHIỀU
                  </Typography>
                  <Typography
                    sx={{ fontSize: "0.72rem", color: "#9a8d7e" }}
                  >
                    Khung giờ học buổi chiều
                  </Typography>
                </Box>
              </Box>

              {renderTable(
                "buoiChieu",
                "BUỔI CHIỀU",
                ["Tiết 1", "Tiết 2", "Tiết 3", "Tiết 4", "Ra chơi"]
              )}
            </Box>
          </Grid>
        </Grid>

        {/* SAVING */}
        {saving && (
          <Box
            sx={{
              mt: 3,
              mx: "auto",
              maxWidth: 340,
              p: 2,
              borderRadius: 3,
              bgcolor: "#f0f7ff",
              border: "1px solid #d9eaff",
            }}
          >
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                mb: 1,
              }}
            >
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <CircularProgress size={15} thickness={5} />
                <Typography
                  sx={{
                    fontSize: "0.8rem",
                    fontWeight: 700,
                    color: "#1769c2",
                  }}
                >
                  Đang lưu thay đổi...
                </Typography>
              </Box>

              <Typography
                sx={{
                  fontSize: "0.8rem",
                  fontWeight: 800,
                  color: "#1769c2",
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
        )}
      </CardContent>
    </Card>
  </Box>
);

}
