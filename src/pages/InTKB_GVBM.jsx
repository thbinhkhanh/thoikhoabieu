import React, { useState, useEffect } from "react";
import {
  Box,
  Typography,
  Paper,
  Grid,
  TextField,
  MenuItem,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  TableContainer,
} from "@mui/material";

import { db } from "../firebase";
import {
  doc,
  getDoc,
  updateDoc,
  collection,
  getDocs,
} from "firebase/firestore";

import {
  LocalizationProvider,
  DatePicker,
} from "@mui/x-date-pickers";

import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import dayjs from "dayjs";
import "dayjs/locale/vi";

import { printTeachersTKB } from "../utils/printTKB_GVBM";
import { exportAllTeachersToExcel } from "../utils/exportAllToExcel_GVBM.js";

import { useGVBM } from "../contexts/ContextGVBM";
import { useSchedule } from "../contexts/ScheduleContext";

const days = ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6"];

const periodsBySession = {
  SÁNG: [1, 2, 3, 4, 5],
  CHIỀU: [1, 2, 3, 4],
};

const EMPTY_SCHEDULE = {
  SÁNG: {
    "Thứ 2": [],
    "Thứ 3": [],
    "Thứ 4": [],
    "Thứ 5": [],
    "Thứ 6": [],
  },
  CHIỀU: {
    "Thứ 2": [],
    "Thứ 3": [],
    "Thứ 4": [],
    "Thứ 5": [],
    "Thứ 6": [],
  },
};

export default function InTKB_GVBM({
  setPrintHandler,
  setExportHandler,
}) {
  const {
    contextRows,
    setContextRows,
    allSchedules,
  } = useGVBM();

  const {
    tkbAllTeachers,
    currentDocId,
  } = useSchedule();

  const [selectedGV, setSelectedGV] = useState("");
  const [selectedMon, setSelectedMon] = useState("");
  const [ngayApDung, setNgayApDung] = useState(dayjs());

  const [scheduleGVBM, setScheduleGVBM] = useState(EMPTY_SCHEDULE);

  const [teachersList, setTeachersList] = useState([]);

  // Cache phân công của tất cả giáo viên
  const [assignmentCache, setAssignmentCache] = useState({});

  // Phân công của giáo viên đang chọn
  const [teacherAssignment, setTeacherAssignment] = useState(null);

  // =====================================================
  // CHUẨN HÓA TÊN GIÁO VIÊN
  // =====================================================

  const normalizeName = (name = "") =>
    String(name)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/\s+/g, "_")
      .trim();

  // =====================================================
  // CHUẨN HÓA TÊN MÔN
  // =====================================================

  const normalizeSubject = (subject = "") =>
    String(subject)
      .normalize("NFC")
      .trim()
      .toUpperCase();

  // =====================================================
  // ĐỊNH DẠNG TÊN MÔN HỌC
  // =====================================================

  const formatSubjectName = (subject = "") => {
    const specialNames = ["HĐTN", "TNXH", "GDTC"];

    return String(subject)
      .trim()
      .split(/\s*,\s*/)
      .map((item) => {
        const upper = item.toLocaleUpperCase("vi-VN");

        if (specialNames.includes(upper)) {
          return upper;
        }

        const words = item
          .toLocaleLowerCase("vi-VN")
          .split(/\s+/);

        return words
          .map((word, index) =>
            index === 0
              ? word.charAt(0).toLocaleUpperCase("vi-VN") +
                word.slice(1)
              : word
          )
          .join(" ");
      })
      .join(", ");
  };

  // =====================================================
  // LẤY VIẾT TẮT MÔN
  // =====================================================

  const getSubjectAbbreviation = (subject, assignment) => {
    const subjectKey = normalizeSubject(subject);

    // Quy định riêng
    const specialMapping = {
      TNXH: "TNXH",
      HĐTN: "HĐTN",
      "TIN HỌC": "",
    };

    if (
      Object.prototype.hasOwnProperty.call(
        specialMapping,
        subjectKey
      )
    ) {
      return specialMapping[subjectKey];
    }

    // Ưu tiên viết tắt từ Firestore
    const vietTatMon = assignment?.vietTatMon || {};

    const matchedKey = Object.keys(vietTatMon).find(
      (key) => normalizeSubject(key) === subjectKey
    );

    if (matchedKey && vietTatMon[matchedKey]) {
      return vietTatMon[matchedKey];
    }

    // Dự phòng
    const mapping = {
      "CÔNG NGHỆ": "CN",
      "ÂM NHẠC": "AN",
      "MĨ THUẬT": "MT",
      "MỸ THUẬT": "MT",
      "ĐẠO ĐỨC": "ĐĐ",
      "THỂ DỤC": "TD",
    };

    return mapping[subjectKey] || subject;
  };

  // =====================================================
  // ĐỊNH DẠNG LỚP + MÔN
  // =====================================================

  const formatClassSubject = (cell, assignment) => {
    if (!cell) return "";

    const lop = String(
      cell.class || cell.lop || cell.className || ""
    ).trim();

    const subject = String(cell.subject || "").trim();

    if (!lop) return "";

    // Nếu lớp đã có hậu tố thì giữ nguyên
    if (/\(.+\)$/.test(lop)) return lop;

    // Lấy danh sách môn từ cache phân công
    const monDay = Array.isArray(assignment?.monDay)
      ? assignment.monDay
      : [];

    // Chỉ dạy một môn thì không thêm hậu tố
    if (monDay.length <= 1) {
      return lop;
    }

    if (!subject) return lop;

    const abbreviation = getSubjectAbbreviation(
      subject,
      assignment
    );

    return abbreviation
      ? `${lop} (${abbreviation})`
      : lop;
  };

  // =====================================================
  // ĐỊNH DẠNG MÔN CHO BẢN IN VÀ EXCEL
  // =====================================================

  const getDisplaySubject = (subject, assignment) => {
    const monDay = Array.isArray(assignment?.monDay)
      ? assignment.monDay
      : [];

    if (monDay.length <= 1 || !subject) {
      return "";
    }

    return getSubjectAbbreviation(subject, assignment);
  };

  // =====================================================
  // TẢI DANH SÁCH GIÁO VIÊN VÀ CACHE PHÂN CÔNG
  // =====================================================

  useEffect(() => {
    let cancelled = false;

    const fetchTeachers = async () => {
      try {
        // Đọc danh sách giáo viên
        const snapshot = await getDocs(
          collection(db, "GVBM_2025-2026")
        );

        if (cancelled) return;

        const gvList = snapshot.docs.map((item) => ({
          id: item.id,
          hoTen: item.data().hoTen,
          monDay: item.data().monDay || [],
        }));

        setContextRows(gvList);

        // Sắp xếp tên giáo viên
        const sortedNames = gvList
          .map((item) => item.hoTen)
          .filter(Boolean)
          .sort((a, b) => {
            const getLastName = (fullName) =>
              fullName.trim().split(" ").slice(-1)[0];

            return getLastName(a).localeCompare(
              getLastName(b),
              "vi"
            );
          });

        setTeachersList(sortedNames);

        if (sortedNames.length > 0) {
          setSelectedGV(sortedNames[0]);
        }

        // =================================================
        // TẢI PHÂN CÔNG TẤT CẢ GIÁO VIÊN MỘT LẦN
        // =================================================

        const entries = await Promise.all(
          gvList
            .filter((gv) => gv.hoTen)
            .map(async (gv) => {
              const teacherId = normalizeName(gv.hoTen);

              try {
                const assignmentSnapshot = await getDoc(
                  doc(
                    db,
                    "PHANCONG_2025-2026",
                    teacherId
                  )
                );

                return [
                  teacherId,
                  assignmentSnapshot.exists()
                    ? assignmentSnapshot.data()
                    : null,
                ];
              } catch (error) {
                console.error(
                  "Lỗi tải phân công:",
                  gv.hoTen,
                  error
                );

                return [teacherId, null];
              }
            })
        );

        if (!cancelled) {
          setAssignmentCache(
            Object.fromEntries(entries)
          );
        }
      } catch (error) {
        console.error(
          "Lỗi lấy danh sách giáo viên:",
          error
        );
      }
    };

    fetchTeachers();

    return () => {
      cancelled = true;
    };
  }, [setContextRows]);

  // =====================================================
  // KHI CHỌN GIÁO VIÊN
  // LẤY PHÂN CÔNG TỪ CACHE VÀ TKB TỪ CONTEXT
  // =====================================================

  useEffect(() => {
    if (!selectedGV) {
      setTeacherAssignment(null);
      setSelectedMon("");
      setScheduleGVBM(EMPTY_SCHEDULE);
      return;
    }

    const key = normalizeName(selectedGV);

    // Lấy phân công từ cache, không đọc Firestore
    const assignment = assignmentCache[key] || null;

    setTeacherAssignment(assignment);

    const monDay = Array.isArray(assignment?.monDay)
      ? assignment.monDay
      : [];

    setSelectedMon(monDay.join(", "));

    // Lấy thời khóa biểu từ context
    const raw =
      tkbAllTeachers?.[currentDocId]?.[key];

    if (raw) {
      const fixed = {
        SÁNG: {},
        CHIỀU: {},
      };

      days.forEach((day) => {
        fixed.SÁNG[day] =
          raw[day]?.morning || [];

        fixed.CHIỀU[day] =
          raw[day]?.afternoon || [];
      });

      setScheduleGVBM(fixed);
    } else {
      setScheduleGVBM(EMPTY_SCHEDULE);
    }
  }, [
    selectedGV,
    assignmentCache,
    tkbAllTeachers,
    currentDocId,
  ]);

  // =====================================================
  // LẤY NGÀY ÁP DỤNG
  // =====================================================

  useEffect(() => {
    const fetchNgayApDung = async () => {
      try {
        const docRef = doc(db, "THONGTIN", "INFO");

        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
          const ngay = docSnap.data().ngayApDung
            ? dayjs(
                docSnap.data().ngayApDung,
                "YYYY/MM/DD"
              )
            : null;

          setNgayApDung(ngay);
        }
      } catch (error) {
        console.error(
          "Lỗi lấy ngày áp dụng:",
          error
        );
      }
    };

    fetchNgayApDung();
  }, []);

  // =====================================================
  // TÍNH TỔNG SỐ TIẾT
  // =====================================================

  const tinhTongTiet = () => {
    let total = 0;

    ["SÁNG", "CHIỀU"].forEach((session) => {
      days.forEach((day) => {
        const arr = scheduleGVBM[session]?.[day];

        if (Array.isArray(arr)) {
          total += arr.filter(
            (item) =>
              item &&
              (
                (item.class &&
                  item.class.trim() !== "") ||
                (item.subject &&
                  item.subject.trim() !== "")
              )
          ).length;
        }
      });
    });

    return total;
  };

  // =====================================================
  // TẠO DỮ LIỆU CHO BẢN IN VÀ EXCEL
  // SỬ DỤNG CACHE, KHÔNG ĐỌC LẠI FIRESTORE
  // =====================================================

  const createAllTeachersData = async () => {
    const gvList = (contextRows || []).map((gvData) => {
      const key = normalizeName(gvData.hoTen);

      const raw =
        tkbAllTeachers?.[currentDocId]?.[key];

      // Lấy phân công từ cache
      const assignment =
        assignmentCache[key] || null;

      const monList = Array.isArray(assignment?.monDay)
        ? assignment.monDay
        : [];

      const tkbForOutput = {};

      if (raw) {
        Object.keys(raw).forEach((day) => {
          const convertItems = (items) =>
            (items || [])
              .filter(Boolean)
              .map((item, index) => {
                const lop =
                  item?.class ||
                  item?.lop ||
                  item?.className ||
                  "";

                const subject = item?.subject || "";

                const displaySubject = getDisplaySubject(
                  subject,
                  assignment
                );

                return {
                  class: lop,
                  subject: displaySubject,
                  tiet:
                    item?.period ||
                    item?.tiet ||
                    index + 1,
                  gio: item?.gio || "",
                };
              });

          tkbForOutput[day] = {
            SÁNG: convertItems(raw[day]?.morning),
            CHIỀU: convertItems(raw[day]?.afternoon),
          };
        });
      } else {
        days.forEach((day) => {
          tkbForOutput[day] = {
            SÁNG: [],
            CHIỀU: [],
          };
        });
      }

      return {
        name: gvData.hoTen,
        tenMon: monList.join(", "),
        tkbData: tkbForOutput,
      };
    });

    // Sắp xếp theo môn học, sau đó theo tên giáo viên
    gvList.sort((a, b) => {
      const subjA = (a.tenMon.split(",")[0] || "").trim();
      const subjB = (b.tenMon.split(",")[0] || "").trim();

      const cmpSubj = subjA.localeCompare(
        subjB,
        "vi",
        { sensitivity: "base" }
      );

      if (cmpSubj !== 0) return cmpSubj;

      const lastName = (fullName) => {
        const parts = fullName.trim().split(" ");
        return parts[parts.length - 1];
      };

      return lastName(a.name).localeCompare(
        lastName(b.name),
        "vi",
        { sensitivity: "base" }
      );
    });

    return gvList;
  };

  // =====================================================
  // IN TOÀN BỘ GIÁO VIÊN
  // =====================================================

  const handlePrint = async () => {
    try {
      const gvList = await createAllTeachersData();

      printTeachersTKB(gvList);
    } catch (error) {
      console.error(
        "Lỗi tạo dữ liệu in TKB:",
        error
      );
    }
  };

  // =====================================================
  // XUẤT EXCEL TOÀN BỘ GIÁO VIÊN
  // =====================================================

  const handleToExcel = async () => {
    try {
      const gvList = await createAllTeachersData();

      exportAllTeachersToExcel(
        gvList,
        {},
        "2025-2026",
        "…",
        "…",
        ngayApDung
      );
    } catch (error) {
      console.error(
        "Lỗi xuất Excel TKB:",
        error
      );
    }
  };

  // =====================================================
  // IN TKB GVCN
  // =====================================================

  const printHandler = () => {
    const isClassName = (value) =>
      /^\d+\.\d+$/.test(String(value || "").trim());

    const gvList = (contextRows || [])
      .filter((item) => isClassName(item.lop))
      .map((gvData) => {
        const lopName = String(gvData.lop || "").trim();

        const schedule =
          allSchedules?.[lopName]?.schedule || {
            SÁNG: days.reduce(
              (acc, day) => ({
                ...acc,
                [day]: Array(
                  periodsBySession.SÁNG.length
                ).fill(""),
              }),
              {}
            ),

            CHIỀU: days.reduce(
              (acc, day) => ({
                ...acc,
                [day]: Array(
                  periodsBySession.CHIỀU.length
                ).fill(""),
              }),
              {}
            ),
          };

        const tkbForPrint = {};

        days.forEach((day) => {
          tkbForPrint[day] = {
            SÁNG: (schedule.SÁNG[day] || []).map(
              (subject) => ({
                subject: subject || "",
              })
            ),

            CHIỀU: (schedule.CHIỀU[day] || []).map(
              (subject) => ({
                subject: subject || "",
              })
            ),
          };
        });

        return {
          name: gvData.hoTen,
          tenLop: lopName,
          tkbData: tkbForPrint,
        };
      });

    printTeachersTKB(gvList);
  };

  // =====================================================
  // GÁN HÀM IN VÀO COMPONENT CHA
  // =====================================================

  useEffect(() => {
    if (setPrintHandler) {
      setPrintHandler(() => handlePrint);
    }
  }, [
    setPrintHandler,
    contextRows,
    tkbAllTeachers,
    currentDocId,
    assignmentCache,
  ]);

  // =====================================================
  // GÁN HÀM XUẤT EXCEL VÀO COMPONENT CHA
  // =====================================================

  useEffect(() => {
    if (setExportHandler) {
      setExportHandler(() => handleToExcel);
    }
  }, [
    setExportHandler,
    contextRows,
    tkbAllTeachers,
    currentDocId,
    ngayApDung,
    assignmentCache,
  ]);

  // =====================================================
  // HIỂN THỊ BẢNG THỜI KHÓA BIỂU
  // =====================================================

  const renderScheduleTable = (session) => {
    return (
      <Box sx={{ mb: 3 }}>
        <Typography
          variant="subtitle1"
          sx={{ fontWeight: "bold", mb: 1 }}
        >
          {session === "SÁNG"
            ? "Buổi sáng"
            : "Buổi chiều"}
        </Typography>

        <TableContainer component={Paper}>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ height: 36 }}>
                <TableCell
                  align="center"
                  sx={{
                    fontWeight: "bold",
                    padding: "4px",
                    bgcolor: "#1976d2",
                    color: "#fff",
                  }}
                >
                  Tiết
                </TableCell>

                {days.map((day) => (
                  <TableCell
                    key={day}
                    align="center"
                    sx={{
                      fontWeight: "bold",
                      padding: "4px",
                      bgcolor: "#1976d2",
                      color: "#fff",
                    }}
                  >
                    {day}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>

            <TableBody>
              {periodsBySession[session].map(
                (period, idx) => (
                  <TableRow
                    key={period}
                    sx={{ height: 36 }}
                  >
                    <TableCell
                      align="center"
                      sx={{ padding: "4px" }}
                    >
                      {period}
                    </TableCell>

                    {days.map((day) => {
                      const cell =
                        scheduleGVBM[session]?.[day]?.[idx];

                      return (
                        <TableCell
                          key={day}
                          align="center"
                          sx={{ padding: "4px" }}
                        >
                          {formatClassSubject(
                            cell,
                            teacherAssignment
                          )}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                )
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Box>
    );
  };

  // =====================================================
  // GIAO DIỆN
  // =====================================================

  return (
    <Box
      sx={{
        px: { xs: 1, sm: 3 },
        py: 4,
        bgcolor: "#e3f2fd",
        minHeight: "100vh",
      }}
    >
      <Paper
        elevation={4}
        sx={{
          maxWidth: 750,
          mx: "auto",
          p: 3,
          borderRadius: 3,
          position: "relative",
        }}
      >
        {/* Tiêu đề */}
        <Box
          sx={{
            position: "relative",
            mt: 1,
            mb: 4,
          }}
        >
          <Typography
            variant="h5"
            align="center"
            fontWeight="bold"
            color="primary"
            gutterBottom
            sx={{ mt: 1 }}
          >
            THỜI KHÓA BIỂU GVBM
          </Typography>
        </Box>

        <Grid
          container
          alignItems="center"
          sx={{
            mt: 4,
            mb: 4,
            flexDirection: {
              xs: "column",
              sm: "row",
            },
          }}
        >
          <Box
            sx={{
              display: "flex",
              flexDirection: {
                xs: "column",
                sm: "row",
              },
              gap: 2,
              width: {
                xs: "100%",
                sm: "auto",
              },
            }}
          >
            <TextField
              select
              label="GV bộ môn"
              value={selectedGV}
              size="small"
              onChange={(event) =>
                setSelectedGV(event.target.value)
              }
              sx={{
                width: {
                  xs: "100%",
                  sm: 270,
                },
              }}
            >
              {teachersList.map((hoTen) => (
                <MenuItem
                  key={hoTen}
                  value={hoTen}
                >
                  {hoTen}
                </MenuItem>
              ))}
            </TextField>

            <TextField
              label="Môn học"
              value={formatSubjectName(selectedMon)}
              size="small"
              InputProps={{
                readOnly: true,
              }}
              sx={{
                width: {
                  xs: "100%",
                  sm: `${Math.max(
                    formatSubjectName(selectedMon).length + 4,
                    12
                  )}ch`,
                },
                minWidth: 100,
                maxWidth: "100%",
              }}
            />
          </Box>

          {/* Tổng số tiết */}
          <Box
            sx={{
              mt: {
                xs: 1,
                sm: 0,
              },
              mb: {
                xs: -3,
                sm: 0,
              },
              ml: {
                xs: 0,
                sm: "auto",
              },
              textAlign: "right",
            }}
          >
            <Typography
              variant="body1"
              sx={{
                color: "text.primary",
                fontWeight: "bold",
              }}
            >
              Tổng số tiết:{" "}
              <Box component="span" sx={{ color: "red" }}>
                {tinhTongTiet()}
              </Box>
            </Typography>
          </Box>
        </Grid>

        {renderScheduleTable("SÁNG")}

        {renderScheduleTable("CHIỀU")}

        {/* Ngày áp dụng */}
        <Box sx={{ mt: 2, mb: 2 }}>
          <LocalizationProvider
            dateAdapter={AdapterDayjs}
            adapterLocale="vi"
          >
            <DatePicker
              label="Ngày áp dụng"
              value={ngayApDung}
              onChange={async (newValue) => {
                setNgayApDung(newValue);

                if (newValue) {
                  const docRef = doc(
                    db,
                    "THONGTIN",
                    "INFO"
                  );

                  await updateDoc(docRef, {
                    ngayApDung: dayjs(newValue).format(
                      "YYYY/MM/DD"
                    ),
                  });
                }
              }}
              slotProps={{
                textField: {
                  size: "small",
                  sx: {
                    maxWidth: "170px",
                  },
                },
              }}
            />
          </LocalizationProvider>
        </Box>
      </Paper>
    </Box>
  );
}