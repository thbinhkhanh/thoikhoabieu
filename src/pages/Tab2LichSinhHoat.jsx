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
  CardContent
} from "@mui/material";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { db } from "../firebase"; // chỉnh đường dẫn đến firebase.js của bạn
import GroupsRoundedIcon from "@mui/icons-material/GroupsRounded";
import CircularProgress from "@mui/material/CircularProgress";

export default function Tab2LichSinhHoat({ saving, progress }) {
  const [localLich, setLocalLich] = useState([]);

  // Fetch dữ liệu
  useEffect(() => {
    const fetchData = async () => {
      try {
        const docSnap = await getDoc(doc(db, "SINHHOATCM", "LICHSINHHOAT"));
        if (docSnap.exists()) {
          const data = docSnap.data(); // { lichSinhHoat: [...] }

          const arr = (data.lichSinhHoat || []).map((item, index) => ({
            khoi: item.khoi || `Khối ${index + 1}`,
            thu: item.thu || "Thứ Hai"
          }));

          setLocalLich(arr);
        } else {
          // Nếu document không tồn tại, dùng dữ liệu mặc định
          const defaultData = [
            { khoi: "Khối 1", thu: "Thứ Hai" },
            { khoi: "Khối 2", thu: "Thứ Ba" },
            { khoi: "Khối 3", thu: "Thứ Tư" },
            { khoi: "Khối 4", thu: "Thứ Năm" },
            { khoi: "Khối 5", thu: "Thứ Sáu" },
          ];
          setLocalLich(defaultData);
        }
      } catch (error) {
        console.error("❌ Lỗi khi lấy dữ liệu LICHSINHHOAT:", error);
      }
    };

    fetchData();
  }, []);

  // Hàm lưu từng ô
  const saveData = async (index, field, value) => {
    try {
      const docRef = doc(db, "SINHHOATCM", "LICHSINHHOAT");
      const updated = [...localLich];
      updated[index][field] = value;
      setLocalLich(updated);

      // Lưu toàn bộ mảng updated vào Firestore
      await updateDoc(docRef, { lichSinhHoat: updated });
      //console.log(`✅ Đã lưu ${field} của Khối ${index + 1}:`, value);
    } catch (err) {
      console.error(`❌ Lỗi khi lưu ${field} của Khối ${index + 1}:`, err);
    }
  };

  
return (
  <Box
    sx={{
      minHeight: "calc(100vh - 250px)",
      p: { xs: 1.5, sm: 2.5, md: 7 },
      bgcolor: "#f3f6fb",
      backgroundImage:
        "radial-gradient(circle at 5% 0%, rgba(59,130,246,0.08), transparent 28%), radial-gradient(circle at 95% 100%, rgba(14,165,233,0.07), transparent 30%)",
    }}
  >
    <Card
      elevation={0}
      sx={{
        maxWidth: 600,
        mx: "auto",
        borderRadius: 4,
        overflow: "hidden",
        bgcolor: "#fff",
        border: "1px solid #e5eaf2",
        boxShadow: "0 12px 40px rgba(30,64,110,0.07)",
      }}
    >
      {/* HEADER */}
      <Box
        sx={{
          px: { xs: 2.5, sm: 3.5 },
          py: 1.5,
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
          <GroupsRoundedIcon sx={{ fontSize: 30 }} />
        </Box>

        <Box sx={{ position: "relative" }}>
          <Typography
            sx={{
              fontSize: { xs: 17, sm: 21 },
              fontWeight: 800,
              letterSpacing: 0.6,
            }}
          >
            LỊCH SINH HOẠT TỔ CHUYÊN MÔN
          </Typography>

          <Typography
            sx={{
              fontSize: 12.5,
              mt: 0.5,
              color: "rgba(255,255,255,0.82)",
              lineHeight: 1.6,
            }}
          >
            Phân bổ ngày sinh hoạt theo từng khối lớp
          </Typography>
        </Box>
      </Box>

      <CardContent
        sx={{
          p: { xs: 2, sm: 3 },
          "&:last-child": { pb: 3 },
        }}
      >
        {/* SECTION TITLE */}
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            mb: 2,
          }}
        >
          <Box>
            <Typography
              sx={{
                fontSize: "0.95rem",
                fontWeight: 800,
                color: "#243b53",
              }}
            >
              LỊCH THEO KHỐI LỚP
            </Typography>
            <Typography
              sx={{
                fontSize: "0.75rem",
                color: "#8291a5",
                mt: 0.3,
              }}
            >
              Chọn thứ sinh hoạt cho từng khối
            </Typography>
          </Box>

          <Box
            sx={{
              px: 1.5,
              py: 0.6,
              borderRadius: 2,
              bgcolor: "#eaf3ff",
              color: "#1769c2",
              fontSize: "0.75rem",
              fontWeight: 800,
            }}
          >
            {localLich.length} KHỐI
          </Box>
        </Box>

        {/* TABLE */}
        <TableContainer
          component={Paper}
          elevation={0}
          sx={{
            borderRadius: 3,
            border: "1px solid #e3eaf3",
            overflow: "hidden",
          }}
        >
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell
                  align="center"
                  sx={{
                    width: "35%",
                    py: 1.5,
                    bgcolor: "#edf4fc",
                    color: "#285581",
                    fontWeight: 800,
                    fontSize: "0.75rem",
                    letterSpacing: 0.5,
                    borderBottom: "1px solid #dce7f3",
                  }}
                >
                  KHỐI LỚP
                </TableCell>

                <TableCell
                  align="center"
                  sx={{
                    width: "65%",
                    py: 1.5,
                    bgcolor: "#edf4fc",
                    color: "#285581",
                    fontWeight: 800,
                    fontSize: "0.75rem",
                    letterSpacing: 0.5,
                    borderBottom: "1px solid #dce7f3",
                  }}
                >
                  THỨ SINH HOẠT
                </TableCell>
              </TableRow>
            </TableHead>

            <TableBody>
              {localLich.length > 0 ? (
                localLich.map((row, i) => (
                  <TableRow
                    key={row.khoi || i}
                    sx={{
                      bgcolor: i % 2 === 0 ? "#fff" : "#f9fbfe",
                      "&:hover": {
                        bgcolor: "#f0f6ff",
                      },
                      "&:last-child td": {
                        borderBottom: 0,
                      },
                      transition: "background-color 0.2s",
                    }}
                  >
                    <TableCell
                      align="center"
                      sx={{
                        py: 1.3,
                        borderColor: "#edf1f6",
                      }}
                    >
                      <Box
                        sx={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          minWidth: 62,
                          px: 1.5,
                          py: 0.65,
                          borderRadius: 2,
                          bgcolor: "#eaf3ff",
                          color: "#1769c2",
                          fontWeight: 800,
                          fontSize: "0.85rem",
                        }}
                      >
                        {row.khoi}
                      </Box>
                    </TableCell>

                    <TableCell
                      align="center"
                      sx={{
                        py: 1,
                        px: 1.5,
                        borderColor: "#edf1f6",
                      }}
                    >
                      <TextField
                        select
                        size="small"
                        fullWidth
                        value={row.thu || ""}
                        onChange={(e) =>
                          saveData(i, "thu", e.target.value)
                        }
                        sx={{
                          "& .MuiOutlinedInput-root": {
                            borderRadius: 2,
                            bgcolor: "#fff",
                            fontSize: "0.85rem",
                            fontWeight: 600,
                            color: "#334155",
                            transition: "all 0.2s",
                            "& fieldset": {
                              borderColor: "#dce5ef",
                            },
                            "&:hover fieldset": {
                              borderColor: "#90bce9",
                            },
                            "&.Mui-focused fieldset": {
                              borderColor: "#1976d2",
                              borderWidth: 1.5,
                            },
                          },
                        }}
                      >
                        {[
                          "Thứ Hai",
                          "Thứ Ba",
                          "Thứ Tư",
                          "Thứ Năm",
                          "Thứ Sáu",
                          "Thứ Bảy",
                        ].map((thu) => (
                          <MenuItem key={thu} value={thu}>
                            {thu}
                          </MenuItem>
                        ))}
                      </TextField>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell
                    colSpan={2}
                    align="center"
                    sx={{
                      py: 4,
                      color: "#8291a5",
                      fontSize: "0.85rem",
                    }}
                  >
                    Đang tải dữ liệu...
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>

        {/* SAVING */}
        {saving && (
          <Box
            sx={{
              mt: 2.5,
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
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 1,
                }}
              >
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
