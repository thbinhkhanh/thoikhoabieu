import { doc, setDoc, writeBatch } from "firebase/firestore";

// === 1. LẤY VÀ KIỂM TRA DỮ LIỆU NGUỒN ===
export const extractAndValidateSchedules = ({
  tkbAllTeachers,
  currentDocId,
  contextSchedule,
}) => {
  const newTKB = {
    ...(tkbAllTeachers?.[currentDocId] || {}),
  };

  if (Object.keys(newTKB).length === 0) {
    throw new Error("Không có dữ liệu TKB_GVBM để lưu!");
  }

  const allSchedules = {
    ...(contextSchedule || {}),
  };

  if (Object.keys(allSchedules).length === 0) {
    throw new Error("Không có dữ liệu TKB_GVCN trong contextSchedule!");
  }

  return { newTKB, allSchedules };
};

// === 2. LƯU TOÀN BỘ TKB_GVBM ===
export const saveTkbGvbmDocument = async ({ db, fileName, newTKB }) => {
  const batchGVBM = writeBatch(db);
  const fileRefGVBM = doc(db, "TKB_GVBM", fileName);

  batchGVBM.set(fileRefGVBM, {
    tkb: newTKB,
    updatedAt: new Date(),
  });

  await batchGVBM.commit();
};

// === 3. CẬP NHẬT TÊN FILE ĐANG MỞ ===
export const updateOpenFileMetadata = async ({ db, fileName }) => {
  const filenameRef = doc(db, "FILE_OPEN", "filename");

  await setDoc(
    filenameRef,
    {
      filed: fileName,
    },
    { merge: true }
  );
};

// === 4. LƯU TOÀN BỘ TKB_GVCN ===
export const saveTkbGvcnDocument = async ({ db, fileName, allSchedules }) => {
  const batchGVCN = writeBatch(db);
  const fileRefGVCN = doc(db, "TKB_GVCN", fileName);

  batchGVCN.set(fileRefGVCN, {
    ...allSchedules,
    updatedAt: new Date(),
  });

  await batchGVCN.commit();
};

// === 5. HÀM LƯU BẢN SAO CHÍNH ===
export const saveAsTKB_GVBM = async (
  newDocId,
  {
    db,
    currentDocId,
    tkbAllTeachers,
    contextSchedule,
    setSaving,
    setProgress,
    setCurrentDocId,
    setLocalDocId,
    setOpenFileName,
    setTkbAllTeachers,
    setChangedCells,
  }
) => {
  if (!newDocId?.trim()) {
    alert("⚠️ Chưa nhập tên file mới để lưu!");
    return;
  }

  const fileName = newDocId.trim();
  const start = performance.now();

  setSaving?.(true);
  setProgress?.(0);

  try {
    // 1. Kiểm tra dữ liệu nguồn
    const { newTKB, allSchedules } = extractAndValidateSchedules({
      tkbAllTeachers,
      currentDocId,
      contextSchedule,
    });
    setProgress?.(15);

    // 2. Lưu TKB_GVBM
    setProgress?.(25);
    await saveTkbGvbmDocument({ db, fileName, newTKB });
    setProgress?.(45);
    console.log("✅ Đã lưu toàn bộ TKB_GVBM:", fileName);

    // 3. Cập nhật FILE_OPEN & tên file đang mở
    await updateOpenFileMetadata({ db, fileName });
    setCurrentDocId?.(fileName);
    setLocalDocId?.(fileName);
    setOpenFileName?.(fileName);
    setProgress?.(55);

    // 4. Lưu TKB_GVCN
    setProgress?.(65);
    setProgress?.(75);
    await saveTkbGvcnDocument({ db, fileName, allSchedules });
    setProgress?.(90);

    console.log(
      "✅ Đã lưu toàn bộ TKB_GVCN:",
      fileName,
      "- Số lớp:",
      Object.keys(allSchedules).length
    );

    // 5. Cập nhật state React
    setTkbAllTeachers?.((prev) => ({
      ...(prev || {}),
      [fileName]: newTKB,
    }));
    setChangedCells?.([]);
    setProgress?.(95);

    // 6. Hoàn tất
    setProgress?.(100);
    console.log(
      `✅ Hoàn tất lưu bản sao TKB. Thời gian: ${(
        performance.now() - start
      ).toFixed(1)}ms`
    );
  } catch (err) {
    console.error("❌ Lỗi khi lưu bản sao TKB:", err);
    alert("❌ Lưu thất bại. Xem console để biết chi tiết.");
  } finally {
    setSaving?.(false);
  }
};

export default saveAsTKB_GVBM;