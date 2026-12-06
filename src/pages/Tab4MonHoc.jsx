import React, { useState, useEffect } from "react";
import {
  Box, Table, TableHead, TableBody, TableRow, TableCell, Checkbox,
  TableContainer, Paper, Stack, Tooltip, IconButton, TextField,
  Typography, LinearProgress, Card, CardContent, Button
} from "@mui/material";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import AddIcon from "@mui/icons-material/Add";
import { doc, getDoc, updateDoc, setDoc } from "firebase/firestore";
import { db } from "../firebase";
import SchoolIcon from "@mui/icons-material/School";

export default function Tab4MonHoc() {
  const [monHoc, setMonHoc] = useState({});
  const [selectedMon, setSelectedMon] = useState(null);
  const [newMon, setNewMon] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState(0);

  const COLS = [
    { docId: "K1", key: "lop1" },
    { docId: "K2", key: "lop2" },
    { docId: "K3", key: "lop3" },
    { docId: "K4", key: "lop4" },
    { docId: "K5", key: "lop5" },
  ];

  const updateMonHocCache = (data) => {
    localStorage.setItem("monHocCache", JSON.stringify(data));
  };

  useEffect(() => {
    const fetchData = async () => {
      try {
        const cached = localStorage.getItem("monHocCache");
        if (cached) {
          setMonHoc(JSON.parse(cached));
          return;
        }

        let loaded = {};
        const monSnap = await getDoc(doc(db, "MONHOC_2025-2026", "MON"));
        const { monHoc: allSubjects = [] } = monSnap.exists() ? monSnap.data() : {};

        allSubjects.forEach(subject => {
          loaded[subject] = { lop1: false, lop2: false, lop3: false, lop4: false, lop5: false };
        });

        for (const { docId, key } of COLS) {
          const snap = await getDoc(doc(db, "MONHOC_2025-2026", docId));
          if (snap.exists()) {
            const { monHoc: monList = [] } = snap.data();
            monList.forEach(subject => {
              if (!loaded[subject]) {
                loaded[subject] = { lop1: false, lop2: false, lop3: false, lop4: false, lop5: false };
              }
              loaded[subject][key] = true;
            });
          }
        }

        setMonHoc(loaded);
        updateMonHocCache(loaded);
      } catch (err) {
        console.error("❌ Lỗi khi tải môn học:", err);
      }
    };

    fetchData();
  }, []);

  const saveData = async (mon, key, value) => {
    try {
      setSaving(true);
      setProgress(30);

      const updated = { ...monHoc, [mon]: { ...monHoc[mon], [key]: value } };
      setMonHoc(updated);
      updateMonHocCache(updated);

      const subjectsChecked = Object.entries(updated)
        .filter(([m, data]) => data[key])
        .map(([m]) => m);
      await updateDoc(doc(db, "MONHOC_2025-2026", key.replace("lop", "K")), { monHoc: subjectsChecked });
      await setDoc(doc(db, "MONHOC_2025-2026", "MON"), { monHoc: Object.keys(updated) });

      setProgress(100);
    } catch (err) {
      console.error(`❌ Lỗi khi lưu môn "${mon}" lớp ${key}:`, err);
    } finally {
      setSaving(false);
      setProgress(0);
    }
  };

  const handleAddMon = async () => {
    if (!newMon.trim() || monHoc.hasOwnProperty(newMon.trim())) return;

    const updated = {
      ...monHoc,
      [newMon.trim()]: { lop1: false, lop2: false, lop3: false, lop4: false, lop5: false }
    };
    setMonHoc(updated);
    updateMonHocCache(updated);
    setNewMon("");

    await setDoc(doc(db, "MONHOC_2025-2026", "MON"), { monHoc: Object.keys(updated) });
  };

  const handleEditMon = async () => {
    if (!selectedMon || !newMon.trim()) return;

    const newName = newMon.trim();
    const updated = { ...monHoc };
    const oldData = updated[selectedMon];

    delete updated[selectedMon];
    updated[newName] = oldData;
    setMonHoc(updated);
    updateMonHocCache(updated);

    await setDoc(doc(db, "MONHOC_2025-2026", "MON"), { monHoc: Object.keys(updated) });

    for (const { docId, key } of COLS) {
      const subjectsChecked = Object.entries(updated)
        .filter(([_, data]) => data[key])
        .map(([m]) => m);
      await setDoc(doc(db, "MONHOC_2025-2026", docId), { monHoc: subjectsChecked });
    }

    setNewMon("");
    setSelectedMon(null);
    setIsEditing(false);
  };

  const handleDeleteMon = async (mon) => {
    if (!window.confirm(`⚠️ Bạn có chắc muốn xóa môn "${mon}" không?`)) return;

    const updated = { ...monHoc };
    delete updated[mon];
    setMonHoc(updated);
    updateMonHocCache(updated);
    setSelectedMon(null);
    setIsEditing(false);

    await setDoc(doc(db, "MONHOC_2025-2026", "MON"), { monHoc: Object.keys(updated) });

    for (const { docId, key } of COLS) {
      const subjectsChecked = Object.entries(updated)
        .filter(([_, data]) => data[key])
        .map(([m]) => m);
      await setDoc(doc(db, "MONHOC_2025-2026", docId), { monHoc: subjectsChecked });
    }
  };

  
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
        maxWidth: 850,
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
          <SchoolIcon sx={{ fontSize: 30, color: "#fff" }} />
        </Box>

        <Box sx={{ position: "relative" }}>
          <Typography
            sx={{
              fontSize: { xs: 17, sm: 21 },
              fontWeight: 800,
              letterSpacing: 0.6,
            }}
          >
            CHỌN MÔN HỌC
          </Typography>

          <Typography
            sx={{
              fontSize: 12.5,
              mt: 0.5,
              color: "rgba(255,255,255,0.82)",
              lineHeight: 1.6,
            }}
          >
            Quản lý môn học và phân bổ môn học theo từng khối lớp
          </Typography>
        </Box>
      </Box>

      {/* CONTENT */}
      <CardContent
        sx={{
          p: { xs: 1.5, sm: 2.5, md: 3.5 },
          "&:last-child": { pb: 3.5 },
        }}
      >
        {/* TIÊU ĐỀ DANH SÁCH */}
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 1,
            mb: 2,
          }}
        >
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.2 }}>
            <Box
              sx={{
                width: 4,
                height: 23,
                borderRadius: 5,
                bgcolor: "#1976d2",
              }}
            />
            <Typography
              sx={{
                fontSize: "0.95rem",
                fontWeight: 800,
                color: "#174b86",
              }}
            >
              DANH SÁCH MÔN HỌC
            </Typography>
          </Box>

          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 0.8,
              px: 1.5,
              py: 0.7,
              borderRadius: 2,
              bgcolor: "#edf5ff",
              border: "1px solid #d9eaff",
            }}
          >
            <SchoolIcon sx={{ fontSize: 17, color: "#1769c2" }} />
            <Typography sx={{ fontSize: 12, color: "#647f9e" }}>
              Tổng số môn:
            </Typography>
            <Typography
              sx={{ fontSize: 14, fontWeight: 800, color: "#1769c2" }}
            >
              {Object.keys(monHoc).length}
            </Typography>
          </Box>
        </Box>

        {/* TABLE */}
        <TableContainer
          component={Paper}
          elevation={0}
          sx={{
            border: "1px solid #e2eaf5",
            borderRadius: 2.5,
            overflowX: "auto",
            "&::-webkit-scrollbar": { height: 6 },
            "&::-webkit-scrollbar-thumb": {
              bgcolor: "#b8cce1",
              borderRadius: 5,
            },
          }}
        >
          <Table size="small" stickyHeader sx={{ minWidth: 650 }}>
            <TableHead>
              <TableRow>
                <TableCell
                  align="center"
                  sx={{
                    backgroundColor: "#1976d2",
                    color: "#fff",
                    fontWeight: 800,
                    fontSize: 11,
                    letterSpacing: 0.4,
                    py: 1.5,
                    whiteSpace: "nowrap",
                    borderColor: "rgba(255,255,255,0.15)",
                  }}
                >
                  STT
                </TableCell>

                <TableCell
                  sx={{
                    backgroundColor: "#1976d2",
                    color: "#fff",
                    fontWeight: 800,
                    fontSize: 11,
                    letterSpacing: 0.4,
                    py: 1.5,
                    whiteSpace: "nowrap",
                    borderColor: "rgba(255,255,255,0.15)",
                  }}
                >
                  MÔN HỌC
                </TableCell>

                {COLS.map((c) => (
                  <TableCell
                    key={c.key}
                    align="center"
                    sx={{
                      backgroundColor: "#1976d2",
                      color: "#fff",
                      fontWeight: 800,
                      fontSize: 11,
                      py: 1.5,
                      whiteSpace: "nowrap",
                      borderColor: "rgba(255,255,255,0.15)",
                    }}
                  >
                    {`LỚP ${c.key.slice(-1)}`}
                  </TableCell>
                ))}

                <TableCell
                  align="center"
                  sx={{
                    backgroundColor: "#1976d2",
                    color: "#fff",
                    fontWeight: 800,
                    fontSize: 11,
                    py: 1.5,
                    whiteSpace: "nowrap",
                    borderColor: "rgba(255,255,255,0.15)",
                  }}
                >
                  ĐIỀU CHỈNH
                </TableCell>
              </TableRow>
            </TableHead>

            <TableBody>
              {Object.entries(monHoc).map(([mon, data], idx) => (
                <TableRow
                  key={mon}
                  hover
                  onClick={() => {
                    if (selectedMon !== mon) {
                      setSelectedMon(mon);
                      setIsEditing(false);
                      setNewMon("");
                    }
                  }}
                  sx={{
                    cursor: "pointer",
                    bgcolor:
                      selectedMon === mon ? "#eaf3ff" : "#fff",
                    "&:hover": {
                      bgcolor:
                        selectedMon === mon ? "#e1efff" : "#f5f9ff",
                    },
                    "& td": {
                      borderColor: "#edf2f8",
                    },
                    transition: "background-color 0.2s ease",
                  }}
                >
                  <TableCell
                    align="center"
                    sx={{
                      width: 55,
                      color: "#8291a5",
                      fontSize: 12,
                      fontWeight: 600,
                      borderLeft:
                        selectedMon === mon
                          ? "3px solid #1976d2"
                          : "3px solid transparent",
                    }}
                  >
                    {idx + 1}
                  </TableCell>

                  <TableCell
                    sx={{
                      minWidth: 150,
                      maxWidth: 200,
                      py: 1.2,
                    }}
                  >
                    <Box
                      sx={{
                        display: "flex",
                        alignItems: "center",
                        gap: 1,
                      }}
                    >
                      <Box
                        sx={{
                          width: 30,
                          height: 30,
                          borderRadius: 2,
                          flexShrink: 0,
                          bgcolor:
                            selectedMon === mon ? "#dcecff" : "#f0f5fa",
                          color:
                            selectedMon === mon ? "#1769c2" : "#8291a5",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <SchoolIcon sx={{ fontSize: 17 }} />
                      </Box>

                      <Tooltip title={mon}>
                        <Typography
                          sx={{
                            fontSize: 13,
                            fontWeight: selectedMon === mon ? 800 : 600,
                            color:
                              selectedMon === mon ? "#174b86" : "#40566f",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                            maxWidth: 150,
                          }}
                        >
                          {mon}
                        </Typography>
                      </Tooltip>
                    </Box>
                  </TableCell>

                  {COLS.map(({ key }) => (
                    <TableCell key={key} align="center" sx={{ py: 0.5 }}>
                      <Checkbox
                        checked={data[key] || false}
                        size="small"
                        onChange={(e) =>
                          saveData(mon, key, e.target.checked)
                        }
                        sx={{
                          p: 0.7,
                          color: "#c3d2e2",
                          "&.Mui-checked": {
                            color: "#1976d2",
                          },
                        }}
                      />
                    </TableCell>
                  ))}

                  <TableCell align="center" sx={{ minWidth: 95 }}>
                    {selectedMon === mon && (
                      <Stack
                        direction="row"
                        spacing={0.7}
                        justifyContent="center"
                      >
                        <Tooltip title="Chỉnh sửa">
                          <IconButton
                            size="small"
                            onClick={(e) => {
                              e.stopPropagation();
                              setIsEditing(true);
                              setNewMon(mon);
                            }}
                            sx={{
                              bgcolor: "#e7f1ff",
                              color: "#1769c2",
                              borderRadius: 1.8,
                              "&:hover": { bgcolor: "#d5e8ff" },
                            }}
                          >
                            <EditIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>

                        <Tooltip title="Xóa">
                          <IconButton
                            size="small"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteMon(mon);
                            }}
                            sx={{
                              bgcolor: "#fff0ed",
                              color: "#d9534f",
                              borderRadius: 1.8,
                              "&:hover": { bgcolor: "#ffe0dc" },
                            }}
                          >
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </Stack>
                    )}
                  </TableCell>
                </TableRow>
              ))}

              {Object.keys(monHoc).length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={COLS.length + 3}
                    align="center"
                    sx={{
                      py: 5,
                      color: "#8291a5",
                      fontSize: 13,
                    }}
                  >
                    Chưa có môn học nào trong danh sách
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>

        {/* FORM THÊM / SỬA */}
        <Box
          sx={{
            mt: 3,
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
                bgcolor: isEditing ? "#fff0df" : "#e7f1ff",
                color: isEditing ? "#df8928" : "#1769c2",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {isEditing ? (
                <EditIcon />
              ) : (
                <AddIcon />
              )}
            </Box>

            <Box>
              <Typography
                sx={{
                  fontWeight: 800,
                  fontSize: "0.95rem",
                  color: "#174b86",
                }}
              >
                {isEditing ? "CHỈNH SỬA MÔN HỌC" : "THÊM MÔN HỌC"}
              </Typography>
              <Typography
                sx={{ fontSize: "0.72rem", color: "#8291a5" }}
              >
                {isEditing
                  ? "Cập nhật thông tin môn học đang chọn"
                  : "Nhập tên để bổ sung môn học vào danh mục"}
              </Typography>
            </Box>
          </Box>

          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 1.5,
              flexWrap: "wrap",
            }}
          >
            <TextField
              label="Tên môn học"
              placeholder="Nhập tên môn học..."
              value={newMon}
              onChange={(e) => setNewMon(e.target.value)}
              size="small"
              sx={{
                flex: 1,
                minWidth: { xs: "100%", sm: 220 },
                "& .MuiOutlinedInput-root": {
                  bgcolor: "#fff",
                  borderRadius: 2,
                  fontSize: 13,
                  "& fieldset": { borderColor: "#d5e1ee" },
                  "&:hover fieldset": { borderColor: "#90bce9" },
                  "&.Mui-focused fieldset": { borderColor: "#1976d2" },
                },
                "& .MuiInputLabel-root": {
                  fontSize: 13,
                },
              }}
            />

            {isEditing ? (
              <>
                <Button
                  variant="contained"
                  onClick={handleEditMon}
                  startIcon={<EditIcon />}
                  sx={{
                    height: 40,
                    px: 2.5,
                    borderRadius: 2,
                    fontSize: 12,
                    fontWeight: 700,
                    bgcolor: "#1976d2",
                    boxShadow: "none",
                    "&:hover": {
                      bgcolor: "#145ca4",
                      boxShadow: "none",
                    },
                  }}
                >
                  Cập nhật
                </Button>

                <Button
                  variant="outlined"
                  onClick={() => {
                    setIsEditing(false);
                    setNewMon("");
                    setSelectedMon(null);
                  }}
                  sx={{
                    height: 40,
                    px: 2,
                    borderRadius: 2,
                    fontSize: 12,
                    fontWeight: 700,
                    color: "#647b91",
                    borderColor: "#cbd9e8",
                    "&:hover": {
                      borderColor: "#90aeca",
                      bgcolor: "#f3f7fb",
                    },
                  }}
                >
                  Hủy
                </Button>
              </>
            ) : (
              <Button
                variant="contained"
                onClick={handleAddMon}
                startIcon={<AddIcon />}
                sx={{
                  height: 40,
                  minWidth: 120,
                  px: 2.5,
                  borderRadius: 2,
                  fontSize: 12,
                  fontWeight: 700,
                  bgcolor: "#1976d2",
                  boxShadow: "none",
                  "&:hover": {
                    bgcolor: "#145ca4",
                    boxShadow: "none",
                  },
                }}
              >
                Thêm
              </Button>
            )}
          </Box>
        </Box>

        {/* TRẠNG THÁI LƯU */}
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
              <Typography
                sx={{
                  fontSize: "0.8rem",
                  fontWeight: 700,
                  color: "#1769c2",
                }}
              >
                Đang lưu thay đổi...
              </Typography>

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
