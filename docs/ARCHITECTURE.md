# Kiến trúc

Giao diện chạy qua Vite với HTML, CSS, TypeScript và điều hướng bằng hash. Trang tĩnh có thể phục vụ qua HTTPS. Các nguồn iTunes Search và MusicBrainz chỉ nhận truy vấn tìm kiếm. Audio nguồn, kết quả micro, bản thu và tiến độ được xử lý hoặc lưu trên thiết bị.

- `music.ts` mô hình MIDI 0–127, trường độ quy theo nốt đen, tông, phạm vi phím, kiểm tra dữ liệu và hàm YIN nhận diện cao độ.
- `content.ts` chứa lộ trình, câu hỏi, bản mẫu và các mẫu hòa âm.
- `audio.ts` tải sample từ FreePats và hiệu chỉnh về tần số A440. Bộ phát lịch các nốt và phách trước 130 ms trên đồng hồ AudioContext. Độ trễ đầu vào có thể bù theo mili giây.
- `practice.ts` trên cùng trục thời gian cho tab, khuông VexFlow, phím cần gảy, điểm gảy và kết quả. Các khoảng thiếu dữ liệu được ghi riêng.
- `pitch-worker.ts` nhận đầu vào đã giải mã và lấy mẫu lại, dò cao độ theo khung, ước lượng BPM, lượng tử hóa và gắn cờ nốt cần nghe lại.
- `poly-worker.ts` và `polyphony.ts` chạy Basic Pitch theo đoạn chồng lấp, giữ phách bắt đầu và cao độ đồng thời. Chỉ tải TensorFlow.js và mô hình khi người dùng chọn chế độ này.
- `remote-source.ts` tải URL tệp trực tiếp trong trình duyệt, kiểm tra dung lượng khi đọc, rồi chuyển vào cùng luồng nhập tệp và phiên phân tích hiện có.
- `tab-audio.ts` mở trình chọn chia sẻ do trình duyệt quản lý và ghi các track âm thanh từ tab được chọn. `export-mp3.ts` dùng Web Worker với LAME để mã hóa bản ghi trên thiết bị.
- `audio-clip.ts` điều khiển phát theo đồng hồ AudioContext và cùng phạm vi Từ–Đến được dùng để nghe, phân tích và mã hóa MP3.
- `score-sheet.ts` nhóm nốt theo ô nhịp để dùng chung trong Phòng soạn và Phòng luyện.
- `harmonize.ts` đề xuất tông bằng hồ sơ cao độ Krumhansl–Kessler, so sánh nốt và phách của từng ô với hợp âm chơi được, rồi chọn chuỗi theo quan hệ hòa âm. Phần rải ưu tiên quãng âm thấp và tránh thêm phím cùng tay khi giai điệu gảy đồng thời.
- `exchange.ts` chuyển tab/MIDI/MusicXML, tạo tệp tải xuống và tra cứu danh mục.
- `tools.ts` cung cấp metronome, chỉnh âm, hợp âm, đệm nhạc/đệm hát và cảm âm.
- `store.ts` lưu hồ sơ, bản nhạc và bản thu trong IndexedDB. LocalStorage giữ hồ sơ mặc định khi IndexedDB không mở được, với bản thu chỉ giữ trong bộ nhớ.
- `public/sw.js` giữ giao diện và dữ liệu ứng dụng đã tải trên thiết bị khi ngoại tuyến.

Các trường `offset` và `layer` cho phép các lớp nốt chồng lên nhau. Khi đổi tông, trình soạn hiển thị cao độ thiếu phím trước khi người dùng xác nhận. Bản phối từ tệp cá nhân bắt đầu ở trạng thái cần nghe kiểm tra.
