
import React, { useState } from "react";

import {
  Box,
  Typography,
  TextField,
  MenuItem,
  Button,
  Stack,
  Card,
  IconButton,
  InputAdornment,
  Snackbar,
  Alert,
  AppBar,
  Toolbar,
} from "@mui/material";

import RemoveRedEyeOutlinedIcon from "@mui/icons-material/RemoveRedEyeOutlined";

import {
  doc,
  getDoc,
} from "firebase/firestore";

import { db } from "../firebase";

export default function Login({ onLogin }) {
  // Mặc định chọn tài khoản TH Bình Khánh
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
      // Đọc tài khoản tại USERS/user hoặc USERS/admin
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

      // Kiểm tra mật khẩu trong trường pass
      if (userData.pass !== matKhau) {
        showMessage(
          "Tên đăng nhập hoặc mật khẩu không chính xác!",
          "error"
        );
        return;
      }

      // Thông tin người dùng đăng nhập
      const profile = {
        username: loginUsername,
        role: loginUsername,
      };

      // Lưu trạng thái đăng nhập riêng cho ứng dụng TKB
      localStorage.setItem("tkb_user", JSON.stringify(profile));

      // Gửi thông tin đăng nhập về App.jsx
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
      bgcolor: "#fff",
      borderRadius: "5px",
      minHeight: 42,
      fontSize: 14,

      "& fieldset": {
        borderColor: "#dbe2ea",
      },

      "&:hover fieldset": {
        borderColor: "#90b4df",
      },

      "&.Mui-focused fieldset": {
        borderColor: "#1976d2",
        borderWidth: 2,
      },
    },

    // Ẩn con mắt mặc định của Microsoft Edge
    "& input::-ms-reveal": {
      display: "none",
    },

    "& input::-ms-clear": {
      display: "none",
    },
  };

  const labelSx = {
    fontSize: 13,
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
            rgba(219, 239, 255, 0.12),
            rgba(239, 246, 255, 0.16)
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
        fontFamily: '"Roboto","Inter","Arial",sans-serif',
      }}
    >
      {/* APP BAR */}
      <AppBar
        position="fixed"
        elevation={0}
        sx={{
          background: "#1976d2",
          height: 48,
          justifyContent: "center",
          zIndex: 1200,
        }}
      >
        <Toolbar
          sx={{
            minHeight: "48px !important",
            height: 48,
            px: { xs: 1.5, sm: 2 },
            gap: 1.2,
          }}
        >
          <Box
            component="img"
            src="/Logo.png"
            alt="Logo"
            sx={{
              height: 30,
              width: "auto",
              objectFit: "contain",
            }}
          />

          <Typography
            sx={{
              color: "#fff",
              fontSize: 15,
              fontWeight: 700,
              ml: 0.5,
              whiteSpace: "nowrap",
            }}
          >
            TH BÌNH KHÁNH
          </Typography>

          <Box sx={{ flex: 1 }} />
        </Toolbar>
      </AppBar>

      {/* NỘI DUNG ĐĂNG NHẬP */}
      <Box
        sx={{
          minHeight: "100vh",
          width: "100%",
          boxSizing: "border-box",
          background: "transparent",
          px: 2,
          pt: "48px",
          pb: 3,
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          fontFamily: '"Roboto","Inter","Arial",sans-serif',
        }}
      >
        <Box sx={{ width: "100%", maxWidth: 440 }}>
          <Card
            elevation={0}
            sx={{
              borderRadius: "14px",
              overflow: "hidden",
              background: "rgba(255,255,255,0.96)",
              border: "1px solid rgba(255,255,255,0.85)",
              boxShadow: "0 16px 50px rgba(15, 65, 120, 0.22)",
              backdropFilter: "blur(10px)",
            }}
          >
            {/* HEADER CARD */}
            <Box
              sx={{
                px: 3,
                py: 1.5,
                background: "#1976d2",
                color: "#fff",
              }}
            >
              <Typography
                sx={{
                  fontSize: 17,
                  fontWeight: 700,
                }}
              >
                Đăng nhập hệ thống
              </Typography>
            </Box>

            {/* CONTENT */}
            <Box sx={{ px: 3, py: 3.5 }}>
              <Stack
                spacing={2.2}
                alignItems="center"
                sx={{ width: "100%" }}
              >
                {/* ICON */}
                <Box
                  sx={{
                    width: "100%",
                    display: "flex",
                    justifyContent: "center",
                    alignItems: "center",
                  }}
                >
                  <Box
                    sx={{
                      width: 60,
                      height: 60,
                      flexShrink: 0,
                      borderRadius: "50%",
                      bgcolor: "#e3f2fd",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 28,
                      border: "3px solid #fff",
                      boxShadow: "0 4px 12px rgba(25,118,210,0.12)",
                    }}
                  >
                    🔐
                  </Box>
                </Box>

                {/* TITLE */}
                <Box
                  sx={{
                    width: "100%",
                    textAlign: "center",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                  }}
                >
                  <Typography
                    sx={{
                      width: "100%",
                      textAlign: "center",
                      fontSize: 24,
                      fontWeight: 700,
                      color: "#1e293b",
                    }}
                  >
                    Chào mừng
                  </Typography>

                  <Typography
                    sx={{
                      width: "100%",
                      textAlign: "center",
                      fontSize: 14,
                      color: "#64748b",
                      mt: 0.5,
                    }}
                  >
                    Vui lòng đăng nhập để sử dụng hệ thống thời khóa biểu
                  </Typography>
                </Box>

                {/* FORM */}
                <Box
                  component="form"
                  onSubmit={handleLogin}
                  sx={{ width: "100%" }}
                >
                  <Stack spacing={2}>
                    {/* CHỌN TÀI KHOẢN ĐĂNG NHẬP */}
                    <Box>
                      <Typography sx={labelSx}>
                        Tài khoản đăng nhập
                      </Typography>

                      <TextField
                        select
                        fullWidth
                        size="small"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        required
                        autoFocus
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
                        textTransform: "none",
                        borderRadius: "12px",
                        py: 1.2,
                        fontWeight: 700,
                        fontSize: 15,
                        boxShadow: "none",
                        background: "#1976d2",

                        "&:hover": {
                          background: "#1565c0",
                          boxShadow: "none",
                        },

                        "&.Mui-disabled": {
                          background: "#90caf9",
                          color: "#fff",
                        },
                      }}
                    >
                      {loading ? "Đang đăng nhập..." : "🔐 Đăng nhập"}
                    </Button>
                  </Stack>
                </Box>

                {/* GHI CHÚ */}
                <Typography
                  sx={{
                    width: "100%",
                    textAlign: "center",
                    fontSize: 12,
                    color: "#94a3b8",
                    pt: 1,
                  }}
                >
                  Hệ thống quản lý và xếp thời khóa biểu
                </Typography>
              </Stack>
            </Box>
          </Card>
        </Box>

        {/* SNACKBAR */}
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
    </Box>
  );
}
