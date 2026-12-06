/*const handleUpdateConflicts = async () => {
    if (!window.confirm("⚠️ Bạn có chắc chắn muốn áp dụng các đề xuất trên vào TKB?")) {
      //console.log("Người dùng hủy cập nhật");
      return;
    }

    try {
      setUpdating(true);   // bắt đầu cập nhật
      setProgress(0);      // reset tiến trình

      // 1️⃣ Ghi Firestore cho từng GV trong conflicts
      for (let cIndex = 0; cIndex < conflicts.length; cIndex++) {
        const conflict = conflicts[cIndex];
        const suggestions = parseUpdateSuggestions(conflict);

        for (let sIndex = 0; sIndex < suggestions.length; sIndex++) {
          const { gv, lop, to } = suggestions[sIndex];
          if (!gv || !lop || !to || !to.session || !to.day || typeof to.period !== "number") continue;

          const docIdGV = convertHoTenToId(gv);
          const gvRef = doc(db, "TKB_GVBM_2025-2026", docIdGV);
          const gvSnap = await getDoc(gvRef);

          const gvData = gvSnap.exists()
            ? gvSnap.data()
            : { schedule: JSON.parse(JSON.stringify(defaultSchedule)), hoTen: gv };

          if (!gvData.schedule[to.session]) gvData.schedule[to.session] = {};
          if (!Array.isArray(gvData.schedule[to.session][to.day])) {
            gvData.schedule[to.session][to.day] = Array(periodsBySession[to.session].length).fill("");
          }

          let oldValue = lop;
          let fromPos = null;
          for (const session of ["SÁNG", "CHIỀU"]) {
            for (const day of days) {
              const arr = gvData.schedule[session]?.[day];
              if (Array.isArray(arr)) {
                for (let i = 0; i < arr.length; i++) {
                  if (arr[i]?.includes(lop)) {
                    oldValue = arr[i];
                    fromPos = { session, day, period: i };
                    break;
                  }
                }
              }
              if (fromPos) break;
            }
            if (fromPos) break;
          }

          gvData.schedule[to.session][to.day][to.period] = oldValue || "";
          if (fromPos) {
            gvData.schedule[fromPos.session][fromPos.day][fromPos.period] = "";
          }

          const totalTiet = Object.values(gvData.schedule).reduce((sumBuoi, buoiObj) => {
            return sumBuoi + Object.values(buoiObj).reduce((sumDay, dayArr) => {
              return sumDay + dayArr.filter(s => s && s.trim() !== "").length;
            }, 0);
          }, 0);

          await setDoc(gvRef, {
            hoTen: gvData.hoTen,
            schedule: gvData.schedule,
            tongTiet: totalTiet
          }, { merge: true });

          // cập nhật tiến trình theo từng suggestion
          const progressValue = Math.round(((cIndex + sIndex / suggestions.length) / conflicts.length) * 50);
          setProgress(progressValue);
          await new Promise(res => setTimeout(res, 10)); // delay nhẹ để UI update
        }
      }

      // 2️⃣ Reload toàn bộ TKB từ Firestore
      setContextRows([]);
      const gvbmSnapshot = await getDocs(collection(db, "GVBM_2025-2026"));
      const gvbmData = gvbmSnapshot.docs.map(docSnap => {
        const { hoTen, monDay } = docSnap.data();
        return { hoTen, monHoc: monDay || [], monDay: monDay || [] };
      });

      const normalizeName = name =>
        name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, "_");

      const mergedData = await Promise.all(
        gvbmData.map(async (item, index) => {
          const docId = normalizeName(item.hoTen);
          const tkbDoc = await getDoc(doc(db, "TKB_GVBM_2025-2026", docId));
          const tkbData = tkbDoc.exists() ? tkbDoc.data().schedule || [] : [];
          setProgress(50 + Math.round(((index + 1) / gvbmData.length) * 50)); // tiến trình 50-100%
          await new Promise(res => setTimeout(res, 10)); // delay nhẹ
          return { ...item, stt: index + 1, tkb: tkbData };
        })
      );

      mergedData.sort((a, b) => {
        const monA = Array.isArray(a.monDay) ? a.monDay[0] : a.monDay;
        const monB = Array.isArray(b.monDay) ? b.monDay[0] : b.monDay;
        return monA.localeCompare(monB, "vi", { sensitivity: "base" });
      });

      setContextRows(mergedData);

      const currentGV = mergedData.find(gv => gv.hoTen === selectedGV);
      if (currentGV) setSchedule(currentGV.tkb);

      setProgress(100); // đảm bảo tiến trình full
      setUpdateDone(true);
      //alert("✅ Đã áp dụng các đề xuất xung đột lên Firestore và đồng bộ TKB!");
    } catch (err) {
      console.error("❌ Lỗi khi ghi Firestore:", err);
      alert("❌ Có lỗi khi ghi Firestore. Xem console để kiểm tra chi tiết.");
    } finally {
      setUpdating(false); // tắt trạng thái cập nhật
    }
  };*/

  /*const handleCheckSchedule_Dexuat = async () => {
    if (!currentDocId) {
      alert("Vui lòng chọn thời khóa biểu!");
      return;
    }

    try {
      // 1. Lấy thời khóa biểu trực tiếp từ Firestore
      const scheduleRef = doc(db, "TKB_GVBM", currentDocId);
      const scheduleSnap = await getDoc(scheduleRef);

      if (!scheduleSnap.exists()) {
        alert("Không tìm thấy thời khóa biểu!");
        return;
      }

      const documentData = scheduleSnap.data();
      const tkb = documentData?.tkb || {};

      // 2. Lấy danh sách giáo viên được phân công
      const phanCongSnapshot = await getDocs(
        collection(db, "PHANCONG_2025-2026")
      );

      const allowedTeacherIds = new Set(
        phanCongSnapshot.docs
          .filter((item) => {
            const data = item.data();

            return (
              data &&
              data.phanCong &&
              typeof data.phanCong === "object" &&
              Object.keys(data.phanCong).length > 0
            );
          })
          .map((item) => item.id)
      );

      // 3. Khởi tạo dữ liệu
      const scheduleMap = {};
      const errorsMap = {};

      // 4. Duyệt lịch giáo viên
      for (const gvId of Object.keys(tkb)) {

        // Chỉ kiểm tra giáo viên có phân công
        if (!allowedTeacherIds.has(gvId)) continue;

        const gvData = tkb[gvId];

        if (!gvData || typeof gvData !== "object") continue;

        const gvName =
          gvData.hoTen || formatGVName(gvId);

        for (const day of Object.keys(gvData)) {
          if (!day.startsWith("Thứ")) continue;

          for (const session of ["morning", "afternoon"]) {
            const periods = gvData[day]?.[session];

            if (!Array.isArray(periods)) continue;

            periods.forEach((tiet) => {
              if (!tiet || typeof tiet !== "object" || !tiet.class) {
                return;
              }

              const lop = String(tiet.class).trim();
              const mon = String(tiet.subject || "?").trim();
              const periodNumber = Number(tiet.period);

              if (
                !lop ||
                !Number.isInteger(periodNumber) ||
                periodNumber <= 0
              ) {
                return;
              }

              // Dùng số tiết thực tế trong Firestore
              const periodIndex = periodNumber - 1;

              const key = `${day}|${session}|${periodNumber}|${lop}`;

              if (!errorsMap[key]) {
                errorsMap[key] = [];
              }

              errorsMap[key].push({
                gvId,
                gvName,
                subject: mon,
              });

              // Build scheduleMap để dùng cho đề xuất
              if (!scheduleMap[session]) {
                scheduleMap[session] = {};
              }

              if (!scheduleMap[session][day]) {
                scheduleMap[session][day] = {};
              }

              if (!scheduleMap[session][day][periodIndex]) {
                scheduleMap[session][day][periodIndex] = [];
              }

              scheduleMap[session][day][periodIndex].push({
                gv: gvName,
                value: `${lop} ${mon}`,
              });
            });
          }
        }
      }

      // 5. Tổng hợp trùng tiết và đề xuất
      const errorMessages = [];

      for (const key in errorsMap) {
        const arr = errorsMap[key];

        if (arr.length <= 1) continue;

        const [day, session, periodNumber, lop] = key.split("|");

        const sessionLabel =
          session === "morning" ? "sáng" : "chiều";

        const gvTrung = arr.map((a) => a.gvName);

        // Tìm giáo viên có tiết liền kề cần giữ nguyên
        const gvCoBlock = gvTrung.find((gvName) =>
          laBlockLienTiep(
            session,
            day,
            lop,
            gvName,
            scheduleMap
          )
        );

        let gvGiuNguyen;
        let gvCanChuyen;

        if (gvCoBlock) {
          gvGiuNguyen = gvCoBlock;
          gvCanChuyen = gvTrung.filter(
            (gv) => gv !== gvCoBlock
          );
        } else {
          gvGiuNguyen = gvTrung[0];
          gvCanChuyen = gvTrung.slice(1);
        }

        let msg =
          `⚠️ Lớp ${lop} (${sessionLabel} ${day}, tiết ${periodNumber}) có ${arr.length} GV cùng dạy: ${gvTrung.join(", ")}\n`;

        msg += `* Đề xuất\n`;
        msg += `- ${gvGiuNguyen}: giữ nguyên\n`;

        msg += gvCanChuyen.map((gv) => {
          const deXuat = deXuatChoTrong(
            gv,
            lop,
            scheduleMap
          );

          return `- ${gv}: 👉 ${deXuat.replace(/tiết (\d+)/g, "(tiết $1)")}`;
        }).join("\n");

        errorMessages.push(msg.trim());
      }

      // 6. Hiển thị kết quả
      setConflicts(
        errorMessages.length > 0
          ? errorMessages
          : ["✅ Không phát hiện trùng tiết trong TKB"]
      );

      setShowConflicts(true);

    } catch (error) {
      console.error("Lỗi kiểm tra và đề xuất thời khóa biểu:", error);
      alert("Không thể kiểm tra thời khóa biểu. Vui lòng thử lại!");
    }
  };*/