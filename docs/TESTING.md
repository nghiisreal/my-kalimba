# Kiểm thử

Đã chạy trên Node.js 24.22.3.

| Lệnh | Kết quả |
| --- | --- |
| `npm test` | 35/35 bài kiểm thử tự động đạt |
| `npm run build` | TypeScript và Vite build thành công |
| `npm audit` | 0 lỗ hổng được registry báo tại thời điểm kiểm tra |

Bộ kiểm thử kiểm tra bố cục phím, ký hiệu quãng tám, trường độ, khoảng âm, chuẩn A440, phát hiện im lặng, tín hiệu cao độ tổng hợp, dữ liệu 23 cấp độ, bộ sample, vòng MIDI, xuất MusicXML, kiểm tra bản nhạc và ký tự HTML. Các kiểm thử URL bổ sung bao phủ tệp MIDI có tên tiếng Việt, luồng tải âm thanh, lỗi CORS, trang nghe nhạc và hủy tải.

Bộ relay preview cục bộ hết thời gian chờ trên môi trường thực thi. Kiểm thử ở máy thật cần có trình duyệt, quyền micro và Kalimba 17/21 phím. Những phép đo với đàn thật, mở tệp MP3 trên từng trình duyệt, CPU/RAM thiết bị, đọc giọng Việt và xử lý tiếng ồn cần xác minh trên thiết bị thực tế.

Kiểm thử bổ sung đã thực hiện:

- Chạy Basic Pitch trên TensorFlow.js CPU, nhận diện C4 và E4 gảy cùng lúc rồi G4 từ tín hiệu thử. Chạy với sample C4 của FreePats và nhận được C4.
- Chạy luồng trên DOM mô phỏng với module từ bản build. Đã kiểm tra trang chủ, 23 cấp độ, câu hỏi và lưu bài hoàn thành, chuyển 17/21 phím, nhánh môi trường thiếu micro, chọn 6/8, G7, mở lớp đệm hát, nhập và lưu tab, nhập MusicXML, mở phòng luyện, đổi giao diện, trang tiến độ và tra cứu giáo viên.
- Nguồn iTunes VN trả HTTP 200 và cho phép CORS. Bản ChatGPT Sites trả cổng đăng nhập của Site riêng tư. Việc duyệt giao diện với người dùng đã đăng nhập và cấp quyền micro cần kiểm tra trên thiết bị học.

- Kiểm tra luồng link YouTube với trình chọn tab mô phỏng, dữ liệu WebM từ mẫu FreePats, nhận diện C4 bằng Basic Pitch và tải MP3. FFprobe xác nhận codec MP3 mono 44.100 Hz. Bộ kiểm thử đã bao phủ giải phóng track khi dừng/hủy và lựa chọn thiếu âm thanh. Hộp thoại chia sẻ thật phụ thuộc máy và trình duyệt của người học.

- Kiểm tra đồng hồ phát và thao tác kéo thanh trên clip mô phỏng 1:30. Tại 0:35, thanh chỉ 38,9%. Đoạn 0:23–0:35 đưa đúng 12 giây dữ liệu vào bộ nhận nốt và mã hóa MP3.
- Kiểm tra SVG do VexFlow dựng trong Phòng soạn và Phòng luyện. C5 hiện số 1′ và làm sáng phím thứ 5 từ trái. A♯5 hiện × và báo thiếu phím trên đàn 17 phím tông C.

- Bài kiểm thử hợp âm nhóm C4, E4, G4 ở cùng thời điểm và kiểm tra thông báo số phím thiếu khi một nốt không có trên đàn.

- Kiểm tra D♯5 gợi ý E5 (phím 3′), giữ nhịp, đổi quãng trước khi chọn nốt gần đúng và giữ phím chính xác của hợp âm khi tạo bản chơi được.

- Kiểm tra hòa âm Đô trưởng (C – F – G7 – C), La thứ và nhịp 6/8. Kiểm tra giữ nốt giai điệu, phím phần đệm đã có trên đàn và tránh thêm phím cùng tay ở thời điểm gảy đồng thời. Luồng kiểm thử giao diện mô phỏng bao phủ nghe đối chiếu, lưu bản riêng, tên hợp âm trên khuông và bộ trộn lớp âm thanh.
