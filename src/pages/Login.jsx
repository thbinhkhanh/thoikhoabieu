
import React, { useState } from "react";

import {
  Box,
  Typography,
  TextField,
  MenuItem,
  Button,
  Stack,
  IconButton,
  InputAdornment,
  Snackbar,
  Alert,
} from "@mui/material";

import LockRoundedIcon from "@mui/icons-material/LockRounded";
import VisibilityRoundedIcon from "@mui/icons-material/VisibilityRounded";
import VisibilityOffRoundedIcon from "@mui/icons-material/VisibilityOffRounded";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import RemoveRedEyeOutlinedIcon from "@mui/icons-material/RemoveRedEyeOutlined";

import { doc, getDoc } from "firebase/firestore";
import { db } from "../firebase";

export default function Login({ onLogin }) {
  const [username, setUsername] = useState("user");
  const [matKhau, setMatKhau] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const [snackbar, setSnackbar] = useState({
    open: false,
    message: "",
    severity: "info",
  });

  const showMessage = (message, severity = "info") => {
    setSnackbar({
      open: true,
      message,
      severity,
    });
  };

  const closeSnackbar = () => {
    setSnackbar((prev) => ({
      ...prev,
      open: false,
    }));
  };

  // ĐĂNG NHẬP USER / ADMIN
  const handleLogin = async (e) => {
    e.preventDefault();

    if (loading) return;

    const loginUsername = username.trim().toLowerCase();

    if (!["user", "admin"].includes(loginUsername)) {
      showMessage("Vui lòng chọn tài khoản đăng nhập!", "error");
      return;
    }

    if (!matKhau) {
      showMessage("Vui lòng nhập mật khẩu!", "error");
      return;
    }

    setLoading(true);

    try {
      const userRef = doc(db, "USERS", loginUsername);
      const userSnap = await getDoc(userRef);

      if (!userSnap.exists()) {
        showMessage(
          "Tên đăng nhập hoặc mật khẩu không chính xác!",
          "error"
        );
        return;
      }

      const userData = userSnap.data();

      if (userData.pass !== matKhau) {
        showMessage(
          "Tên đăng nhập hoặc mật khẩu không chính xác!",
          "error"
        );
        return;
      }

      const profile = {
        username: loginUsername,
        role: loginUsername,
      };

      localStorage.setItem("tkb_user", JSON.stringify(profile));

      onLogin?.(profile);
    } catch (err) {
      console.error("Lỗi đăng nhập:", err);

      showMessage(
        "Không thể đăng nhập. Vui lòng kiểm tra kết nối và quyền Firestore!",
        "error"
      );
    } finally {
      setLoading(false);
    }
  };

  // STYLE Ô NHẬP
  const fieldSx = {
    "& .MuiOutlinedInput-root": {
      minHeight: 45,
      borderRadius: "8px",
      bgcolor: "#fff",
      fontSize: 14,
      color: "#1e293b",

      "& fieldset": {
        borderColor: "#dbe2ea",
      },

      "&:hover fieldset": {
        borderColor: "#60a5fa",
      },

      "&.Mui-focused fieldset": {
        borderColor: "#1976d2",
        borderWidth: 1.5,
      },
    },

    "& input::-ms-reveal": {
      display: "none",
    },

    "& input::-ms-clear": {
      display: "none",
    },
  };

  const labelSx = {
    fontSize: 12.5,
    fontWeight: 650,
    color: "#334155",
    mb: 0.8,
  };

  

return (
  <Box
    sx={{
      minHeight: "100vh",
      width: "100%",
      boxSizing: "border-box",
      backgroundImage: `
        linear-gradient(
          135deg,
          rgba(219, 239, 255, 0.30),
          rgba(239, 246, 255, 0.35)
        ),
        url("/background.png")
      `,
      backgroundSize: "cover",
      backgroundPosition: "center center",
      backgroundRepeat: "no-repeat",
      backgroundAttachment: {
        xs: "scroll",
        md: "fixed",
      },
      fontFamily: '"Segoe UI", "Roboto", Arial, sans-serif',
    }}
  >
    {/* NỘI DUNG ĐĂNG NHẬP */}
    <Box
      sx={{
        minHeight: "100vh",
        width: "100%",
        boxSizing: "border-box",
        px: { xs: 2, sm: 3 },
        pt: "48px",
        pb: 3,
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      {/* KHUNG XANH */}
      <Box
        sx={{
          width: "100%",
          maxWidth: 680,
          minHeight: { xs: "auto", md: 390 },
          display: "grid",
          gridTemplateColumns: {
            xs: "1fr",
            md: "1fr 0.9fr",
          },
          position: "relative",
          overflow: "hidden",
          borderRadius: { xs: "14px", md: "18px" },
          background:
            "linear-gradient(125deg, #2878bd 0%, #1265a9 55%, #07538f 100%)",
          boxShadow: "0 16px 42px rgba(15, 65, 115, 0.25)",
        }}
      >
        {/* TRANG TRÍ NỀN */}
        <Box
          sx={{
            position: "absolute",
            width: 320,
            height: 320,
            borderRadius: "50%",
            border: "1px solid rgba(255,255,255,0.08)",
            top: -180,
            left: -150,
            pointerEvents: "none",
          }}
        />

        <Box
          sx={{
            position: "absolute",
            width: 350,
            height: 350,
            borderRadius: "50%",
            background: "rgba(255,255,255,0.055)",
            bottom: -260,
            left: 10,
            pointerEvents: "none",
          }}
        />

        {/* BÊN TRÁI */}
        <Box
          sx={{
            position: "relative",
            zIndex: 1,
            px: { xs: 2.5, sm: 3, md: 3.5 },
            py: { xs: 2.5, md: 3 },
            minHeight: { xs: 190, md: 390 },
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            color: "#fff",
          }}
        >
          <Typography
            sx={{
              fontSize: { xs: 25, sm: 28, md: 30 },
              fontWeight: 800,
              letterSpacing: 1.3,
              lineHeight: 1.2,
              mb: 1.2,
              textShadow: "0 2px 8px rgba(0,0,0,0.12)",
            }}
          >
            WELCOME
          </Typography>

          <Typography
            sx={{
              fontSize: 12.5,
              fontWeight: 700,
              letterSpacing: 0.8,
              mb: 1.5,
              color: "#d8ecff",
            }}
          >
            HỆ THỐNG THỜI KHÓA BIỂU
          </Typography>

          <Typography
            sx={{
              maxWidth: 270,
              fontSize: 12,
              lineHeight: 1.7,
              color: "rgba(255,255,255,0.85)",
            }}
          >
            Chào mừng thầy cô đến với hệ thống quản lý
            và xếp thời khóa biểu Trường Tiểu học Bình Khánh.
            Hệ thống hỗ trợ tra cứu, quản lý và sắp xếp
            thời khóa biểu thuận tiện, hiệu quả.
          </Typography>

          <Box
            sx={{
              mt: 2.5,
              width: 48,
              height: 3,
              borderRadius: 5,
              bgcolor: "#b9e0ff",
            }}
          />

          <Typography
            sx={{
              mt: 1.2,
              fontSize: 10,
              color: "rgba(255,255,255,0.7)",
            }}
          >
            © TH Bình Khánh
          </Typography>
        </Box>

        {/* BÊN PHẢI - ĐĂNG NHẬP */}
        <Box
          sx={{
            position: "relative",
            zIndex: 2,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            px: { xs: 2, sm: 2.5, md: 2 },
            py: { xs: 2, md: 2.5 },
          }}
        >
          <Box
            sx={{
              width: "100%",
              maxWidth: 270,
              bgcolor: "#fff",
              borderRadius: "13px",
              px: { xs: 2, sm: 2.5 },
              py: 2.5,
              boxShadow: "0 10px 28px rgba(0,35,75,0.18)",
            }}
          >
            <Typography
              sx={{
                fontSize: 22,
                fontWeight: 800,
                color: "#155b91",
                mb: 0.4,
              }}
            >
              Đăng nhập
            </Typography>

            <Typography
              sx={{
                fontSize: 10.5,
                color: "#64748b",
                mb: 2,
              }}
            >
              Đăng nhập để tiếp tục sử dụng hệ thống
            </Typography>

            {/* FORM */}
            <Box
              component="form"
              onSubmit={handleLogin}
            >
              <Stack spacing={1.5}>
                {/* TÀI KHOẢN */}
                <Box>
                  <Typography sx={labelSx}>
                    Tài khoản
                  </Typography>

                  <TextField
                    select
                    fullWidth
                    size="small"
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      setMatKhau("");
                    }}
                    sx={fieldSx}
                  >
                    <MenuItem value="user">
                      TH Bình Khánh
                    </MenuItem>

                    <MenuItem value="admin">
                      Admin
                    </MenuItem>
                  </TextField>
                </Box>

                {/* MẬT KHẨU */}
                <Box>
                  <Typography sx={labelSx}>
                    Mật khẩu
                  </Typography>

                  <TextField
                    fullWidth
                    size="small"
                    type={showPassword ? "text" : "password"}
                    value={matKhau}
                    onChange={(e) => setMatKhau(e.target.value)}
                    placeholder="Nhập mật khẩu"
                    autoComplete="current-password"
                    required
                    sx={fieldSx}
                    InputProps={{
                      endAdornment: (
                        <InputAdornment position="end">
                          <IconButton
                            size="small"
                            onClick={() =>
                              setShowPassword((prev) => !prev)
                            }
                            edge="end"
                            aria-label="Hiện hoặc ẩn mật khẩu"
                            sx={{ color: "#64748b" }}
                          >
                            <RemoveRedEyeOutlinedIcon fontSize="small" />
                          </IconButton>
                        </InputAdornment>
                      ),
                    }}
                  />
                </Box>

                {/* NÚT ĐĂNG NHẬP */}
                <Button
                  type="submit"
                  variant="contained"
                  fullWidth
                  disabled={loading}
                  sx={{
                    mt: 0.5,
                    minHeight: 38,
                    borderRadius: "7px",
                    textTransform: "none",
                    fontSize: 13,
                    fontWeight: 750,
                    background:
                      "linear-gradient(100deg, #0879b9, #1262a5)",
                    boxShadow: "0 4px 12px rgba(18,98,165,0.2)",

                    "&:hover": {
                      background:
                        "linear-gradient(100deg, #066ba7, #0d548f)",
                      boxShadow: "0 5px 14px rgba(18,98,165,0.25)",
                    },

                    "&.Mui-disabled": {
                      color: "#fff",
                      background: "#8bb8d9",
                    },
                  }}
                >
                  {loading ? "Đang đăng nhập..." : "Đăng nhập  →"}
                </Button>
              </Stack>
            </Box>

            <Typography
              sx={{
                mt: 2,
                textAlign: "center",
                fontSize: 9.5,
                color: "#94a3b8",
              }}
            >
              Hệ thống quản lý và xếp thời khóa biểu
            </Typography>
          </Box>
        </Box>
      </Box>
    </Box>

    {/* THÔNG BÁO */}
    <Snackbar
      open={snackbar.open}
      autoHideDuration={4000}
      onClose={closeSnackbar}
      anchorOrigin={{
        vertical: "bottom",
        horizontal: "right",
      }}
    >
      <Alert
        severity={snackbar.severity}
        variant="filled"
        onClose={closeSnackbar}
        sx={{ borderRadius: 2 }}
      >
        {snackbar.message}
      </Alert>
    </Snackbar>
  </Box>
);


}
