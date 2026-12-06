import React, { createContext, useContext, useState, useEffect } from "react";

const GVBMContext = createContext(null);

export const useGVBM = () => {
  const context = useContext(GVBMContext);
  if (!context) {
    throw new Error("useGVBM must be used within a GVBMProvider");
  }
  return context;
};

const readStorage = (key, fallback) => {
  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : fallback;
  } catch {
    return fallback;
  }
};

const writeStorage = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn(`Không thể lưu ${key} vào localStorage:`, err);
  }
};

export const GVBMProvider = ({ children }) => {
  // 1. Danh sách giáo viên bộ môn
  const [contextRows, setContextRows] = useState(() =>
    readStorage("gvbm_contextRows", [])
  );

  // 2. Dữ liệu phân công theo từng gvbmId: { [gvbmId]: { hoTen, monDay, phanCong, classPeriods, offTimes, vietTatMon, thinhGiang, totalPeriods } }
  const [phanCongById, setPhanCongById] = useState(() =>
    readStorage("gvbm_phanCongById", {})
  );

  // 3. Lịch / thời khóa biểu (giữ tương thích)
  const [allSchedules, setAllSchedules] = useState(() =>
    readStorage("gvbm_allSchedules", {})
  );

  useEffect(() => {
    writeStorage("gvbm_contextRows", contextRows);
  }, [contextRows]);

  useEffect(() => {
    writeStorage("gvbm_phanCongById", phanCongById);
  }, [phanCongById]);

  useEffect(() => {
    writeStorage("gvbm_allSchedules", allSchedules);
  }, [allSchedules]);

  // Helper cập nhật phân công cho 1 giáo viên (hoặc ghi đè cả map)
  const updatePhanCongById = (gvbmId, data) => {
    if (!gvbmId) return;
    setPhanCongById((prev) => ({
      ...prev,
      [gvbmId]: {
        ...(prev[gvbmId] || {}),
        ...data,
      },
    }));
  };

  const value = {
    contextRows,
    setContextRows,
    phanCongById,
    setPhanCongById,
    updatePhanCongById,
    allSchedules,
    setAllSchedules,
  };

  return <GVBMContext.Provider value={value}>{children}</GVBMContext.Provider>;
};