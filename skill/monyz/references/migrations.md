# Nâng cấp cấu trúc sổ (khi sổ cũ hơn skill)

Đọc khi bước kiểm sổ đầu phiên (SKILL.md §1.1) thấy `Phiên bản cấu trúc` của sổ **nhỏ hơn** cấu trúc skill hiểu
(ghi đầu [schema.md](schema.md)). Sổ **lớn hơn** skill thì không nâng cấp gì: báo người dùng cài lại skill (§3).

## 1. Quy tắc chung

1. **Hỏi trước, nâng sau.** Nói ngắn: sổ đang ở cấu trúc mấy, nâng lên mấy, thêm gì (lấy cột "Thêm gì" của §2), dữ liệu cũ
   giữ nguyên. Chờ người dùng đồng ý.
2. Hai cách, đề nghị theo thứ tự:
   - **a. Menu trong Sheets** (nếu sổ có menu monyz): monyz → Nâng cấp cấu trúc dữ liệu. Apps Script làm hết, đầy đủ nhất.
   - **b. Skill tự nâng qua connector**: làm đúng các bước của từng phiên bản ở §2, **lần lượt** từ phiên bản của sổ + 1
     tới phiên bản skill hiểu. Không nhảy cóc.
3. **Không xoá, không sửa** dữ liệu có sẵn. Chỉ thêm tab, thêm cột vào **cuối** dòng tiêu đề, thêm dòng ở tab Cài đặt.
   Tab đích đã có (người dùng tự tạo trùng tên) → dừng và hỏi, không ghi đè.
4. Sau **mỗi** phiên bản: ghi `Phiên bản cấu trúc` ở tab Cài đặt = số đó (sửa ô Giá trị nếu đã có dòng, chưa có thì thêm
   dòng `Phiên bản cấu trúc | <số>`). Lỗi giữa chừng thì lần sau chạy tiếp từ phiên bản đã ghi.
5. Xong: chạy lại kiểm sổ (§1.1), đọc `'Kiểm tra'!B1`, báo kết quả. Nhắc: người có menu monyz nên chạy thêm
   monyz → Cài đặt / cập nhật cấu trúc sổ để áp lại định dạng, danh sách chọn (connector không dựng được phần này).

## 2. Các phiên bản

| Lên | Thêm gì | Bước khi nâng qua connector |
|---|---|---|
| 2 | Khoá `Phiên bản cấu trúc` ở Cài đặt; tab `Kiểm tra` (công thức đánh dấu dòng sai); số chính trên tab `Dashboard` bằng công thức | §2.1 |

### 2.1 Lên cấu trúc 2

1. **Tab Kiểm tra.** Sổ chưa có tab `Kiểm tra`:
   1. Chép tab `Kiểm tra` của **template gốc** sang sổ: lệnh chép tab sang bảng tính khác của connector (Sheets API
      `spreadsheets.sheets.copyTo`, `destinationSpreadsheetId` = mã sổ). Mã template: §4.
   2. Tab chép sang có tên `Bản sao của Kiểm tra` (hoặc `Copy of Kiểm tra`): đổi tên thành `Kiểm tra` bằng batchUpdate:
      ```json
      {"requests": [{"updateSheetProperties": {"properties": {"sheetId": <sheetId tab vừa chép>, "title": "Kiểm tra"},
        "fields": "title"}}]}
      ```
   3. Đọc `'Kiểm tra'!B1`: phải là **số** (0 hoặc số dòng lỗi). Ra `#REF!`/`#N/A`/`#ERROR!` → công thức không khớp vị trí cột
      của sổ (người dùng đã chèn/di chuyển cột): xoá tab vừa chép (hỏi trước), báo người dùng chạy menu monyz → Cài đặt /
      cập nhật cấu trúc sổ (Apps Script dựng công thức theo vị trí cột thật), vẫn làm tiếp bước 3.
2. **Dashboard số chính.** Bỏ qua khi nâng qua connector: tab Dashboard có thể đang chứa biểu đồ Apps Script, chép đè dễ mất.
   Báo: "Số chính trên Dashboard sẽ có khi bạn chạy menu monyz → Cài đặt / cập nhật cấu trúc sổ; không chạy cũng không sao,
   mình vẫn tính số cho bạn trong chat."
3. **Cài đặt:** thêm dòng `Phiên bản cấu trúc | 2` (hoặc sửa ô Giá trị nếu đã có).

Đã thử 2026-12-19 trên bản sao sổ mẫu hạ về cấu trúc 1: tab chép sang tên `Bản sao của Kiểm tra`, nằm cuối danh sách tab
(để nguyên được); sau khi đổi tên, B1 = 0, thêm một dòng sai thì B1 = 1 và bảng chỉ đúng dòng đó (công thức đọc dữ liệu
của sổ đích).

Cấu trúc 1 → 2 **không đổi cột** của các tab dữ liệu, nên ghi giao dịch được ngay sau bước 3, kể cả khi bước 1 phải bỏ dở.

## 3. Sổ mới hơn skill

`Phiên bản cấu trúc` của sổ > cấu trúc skill hiểu → **không ghi gì** (đọc vẫn được nhưng nói rõ có thể thiếu cột mới). Báo:

> Sổ của bạn ở cấu trúc <sổ>, còn skill monyz bạn đang cài chỉ hiểu tới cấu trúc <skill>. Bạn cài lại skill bằng cách dán vào
> chat: "Cài skill này: https://github.com/getlogidata/monyz/tree/main/skill/monyz", rồi mở chat mới nhé.

## 4. Template gốc

| | |
|---|---|
| Tên | `monyz - Sổ mới` |
| Mã file (spreadsheetId) | `1zK1tosIIZ6wZqA_LLifjUekGRk73VG21WfHveEmiRTk` |
| Link tự tạo bản sao | https://docs.google.com/spreadsheets/d/1zK1tosIIZ6wZqA_LLifjUekGRk73VG21WfHveEmiRTk/copy |
| Cấu trúc | 2 |

Template phải chia sẻ "Bất kỳ ai có đường liên kết: Người xem" thì lệnh chép tab mới chạy được từ tài khoản người dùng.
