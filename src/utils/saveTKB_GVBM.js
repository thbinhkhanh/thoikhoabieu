import { doc, getDoc, writeBatch } from "firebase/firestore";

// === 1. TẠO BẢNG RỖNG CHO 1 LỚP ===
export const buildEmptySchedule = (days, periodsBySession) => ({
  SÁNG: Object.fromEntries(
    days.map((d) => [d, Array(periodsBySession["SÁNG"].length).fill("")])
  ),
  CHIỀU: Object.fromEntries(
    days.map((d) => [d, Array(periodsBySession["CHIỀU"].length).fill("")])
  ),
});

// === 2. SO SÁNH 2 SLOT ===
export const isEqualSlot = (a, b) =>
  (a?.class || "") === (b?.class || "") &&
  (a?.subject || "") === (b?.subject || "") &&
  (a?.period || null) === (b?.period || null);

// === 3. TẠO BỘ SUY LUẬN MÔN HỌC TỪ monDay ===
export const buildSubjectResolver = (monDay = []) => {
  const vietTatToMon = Object.fromEntries(
    monDay
      .map((mon) => {
        const vt = mon
          .split(" ")
          .map((t) => t[0] || "")
          .join("")
          .toUpperCase();
        return [vt, mon];
      })
      .filter(([vt]) => vt)
  );

  const normalize = (s) =>
    String(s || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();

  const hasTin = monDay.map(normalize).includes("tin hoc");

  const inferSubject = (provided) => {
    if (provided?.trim()) {
      return vietTatToMon[provided.trim().toUpperCase()] || provided;
    }

    if (monDay.length === 1) {
      return monDay[0];
    }

    if (hasTin) {
      return monDay.find((m) => normalize(m) === "tin hoc") || "Tin học";
    }

    return monDay[0] || "";
  };

  return { vietTatToMon, inferSubject };
};

// === 4. LẤY DANH SÁCH MÔN DẠY CỦA GV ===
export const fetchTeacherSubjects = async ({
  db,
  gvId,
  selectedGV,
  rows = [],
  collectionName = "GVBM_2025-2026",
}) => {
  let monDay = rows.find((r) => r.hoTen === selectedGV)?.monDay || [];

  if (monDay.length > 0) return monDay;

  try {
    const gvDoc = await getDoc(doc(db, collectionName, gvId));
    if (gvDoc.exists()) {
      monDay = gvDoc.data().monDay || [];
    }
  } catch (e) {
    console.warn("⚠️ Không lấy được monDay từ GVBM:", e);
  }

  return monDay;
};

// === 5. CHUẨN HÓA LỊCH GV & ĐỒNG BỘ LỚP SANG GVCN ===
export const buildUpdatedSchedules = ({
  days,
  periodsBySession,
  schedule,
  oldTkbGVInput,
  contextSchedule,
  monDay,
}) => {
  const { vietTatToMon, inferSubject } = buildSubjectResolver(monDay);

  // Sao chép dữ liệu cũ, không sửa trực tiếp dữ liệu gốc
  const nextTkbGV = JSON.parse(JSON.stringify(oldTkbGVInput || {}));
  const updatedContextGVCN = { ...(contextSchedule || {}) };
  const changedClasses = new Map();

  for (const sessionLabel of ["SÁNG", "CHIỀU"]) {
    const sessionKey = sessionLabel === "SÁNG" ? "morning" : "afternoon";
    const numPeriods = periodsBySession[sessionLabel].length;

    for (const day of days) {
      const newArr = (
        schedule[sessionLabel]?.[day] || Array(numPeriods).fill(null)
      ).map((val, idx) => {
        if (!val) return null;

        if (typeof val === "object") {
          const cls = (val.class || "").trim();
          if (!cls) return null;

          return {
            class: cls,
            subject: inferSubject(val.subject),
            period: idx + 1,
          };
        }

        if (typeof val === "string") {
          const raw = val.trim();
          if (!raw) return null;

          const match = raw.match(/^(.+?)\s*\((.+?)\)$/);
          if (match) {
            const lop = match[1].trim();
            const vt = match[2].trim().toUpperCase();

            return {
              class: lop,
              subject: vietTatToMon[vt] || inferSubject(""),
              period: idx + 1,
            };
          }

          return {
            class: raw,
            subject: inferSubject(""),
            period: idx + 1,
          };
        }

        return null;
      });

      const oldArr = [
        ...(nextTkbGV?.[day]?.[sessionKey] || Array(numPeriods).fill(null)),
      ];

      if (!nextTkbGV[day]) {
        nextTkbGV[day] = {};
      }
      nextTkbGV[day][sessionKey] = [...newArr];

      newArr.forEach((newSlot, idx) => {
        const oldSlot = oldArr[idx] || null;

        if (!isEqualSlot(oldSlot, newSlot)) {
          const oldClass = oldSlot?.class;
          if (oldClass) {
            if (!updatedContextGVCN[oldClass]) {
              updatedContextGVCN[oldClass] = buildEmptySchedule(
                days,
                periodsBySession
              );
            }
            updatedContextGVCN[oldClass][sessionLabel][day][idx] = "";
            changedClasses.set(oldClass, updatedContextGVCN[oldClass]);
          }
        }

        if (newSlot?.class) {
          const cls = newSlot.class;
          if (!updatedContextGVCN[cls]) {
            updatedContextGVCN[cls] = buildEmptySchedule(
              days,
              periodsBySession
            );
          }
          updatedContextGVCN[cls][sessionLabel][day][idx] =
            newSlot.subject || "";
          changedClasses.set(cls, updatedContextGVCN[cls]);
        }
      });
    }
  }

  return { nextTkbGV, updatedContextGVCN, changedClasses };
};

// === 6. HÀM LƯU CHÍNH ===
export const saveTKB_GVBM = async ({
  db,
  currentDocId,
  selectedGV,
  rows,
  days,
  periodsBySession,
  schedule,
  contextSchedule,
  convertHoTenToId,
  setSaving,
  setProgress,
  setTkbAllTeachers,
  setContextSchedule,
}) => {
  if (!currentDocId) {
    alert("⚠️ Chưa mở file nào để lưu!");
    return;
  }

  const start = performance.now();
  setSaving?.(true);
  setProgress?.(10);

  try {
    const gvId = convertHoTenToId(selectedGV);
    if (!gvId) {
      alert("⚠️ Chưa chọn giáo viên để lưu!");
      return;
    }

    const monDay = await fetchTeacherSubjects({
      db,
      gvId,
      selectedGV,
      rows,
    });
    setProgress?.(35);

    const fileRefGVBM = doc(db, "TKB_GVBM", currentDocId);
    const snapGVBM = await getDoc(fileRefGVBM);
    const oldDataGVBM = snapGVBM.exists() ? snapGVBM.data() : { tkb: {} };

    const { nextTkbGV, updatedContextGVCN, changedClasses } =
      buildUpdatedSchedules({
        days,
        periodsBySession,
        schedule,
        oldTkbGVInput: oldDataGVBM.tkb?.[gvId] || {},
        contextSchedule,
        monDay,
      });

    setProgress?.(65);

    const batch = writeBatch(db);

    // 1) Lưu TKB_GVBM
    batch.set(
      fileRefGVBM,
      {
        ...oldDataGVBM,
        tkb: {
          ...(oldDataGVBM.tkb || {}),
          [gvId]: nextTkbGV,
        },
        updatedAt: new Date(),
      },
      { merge: true }
    );

    // 2) Lưu TKB_GVCN
    const fileRefGVCN = doc(db, "TKB_GVCN", currentDocId);
    const snapGVCN = await getDoc(fileRefGVCN);

    if (snapGVCN.exists()) {
      if (changedClasses.size > 0) {
        batch.set(fileRefGVCN, Object.fromEntries(changedClasses), {
          merge: true,
        });
      } else {
        batch.set(fileRefGVCN, { updatedAt: new Date() }, { merge: true });
      }
    } else {
      const fullEmpty = Object.fromEntries(
        Object.keys(updatedContextGVCN).map((cls) => [
          cls,
          updatedContextGVCN[cls] || buildEmptySchedule(days, periodsBySession),
        ])
      );
      batch.set(fileRefGVCN, fullEmpty, { merge: true });
    }

    await batch.commit();
    setProgress?.(90);

    // 3) Cập nhật state React
    setTkbAllTeachers?.((prev) => ({
      ...(prev || {}),
      [currentDocId]: {
        ...(prev?.[currentDocId] || {}),
        [gvId]: nextTkbGV,
      },
    }));

    setContextSchedule?.(updatedContextGVCN);
    setProgress?.(100);

    console.log(
      `✅ Đã lưu TKB GV ${selectedGV} vào TKB_GVBM và TKB_GVCN. Thời gian: ${(
        performance.now() - start
      ).toFixed(1)}ms`
    );
  } catch (err) {
    console.error("❌ Lỗi lưu GV:", err);
    alert("❌ Save GVBM - Lưu thất bại. Xem console để biết chi tiết.");
  } finally {
    setSaving?.(false);
  }
};

export default saveTKB_GVBM;