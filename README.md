# Kalimba Academy — Học viện Kalimba

Website tiếng Việt để học trên đàn Kalimba thật. Giáo trình có 23 cấp độ và 46 bài. Các công cụ chạy trên trình duyệt, lưu tiến độ và bản nhạc theo thiết bị.

## Chạy tại máy

Dùng Node.js 20.19 trở lên hoặc 22.12 trở lên.

```sh
npm ci
npm run dev
```

Mở URL localhost do Vite in ra. Micro cần localhost hoặc HTTPS. Trình duyệt sẽ hỏi quyền khi bấm **Bật micro** hoặc **Thu âm**.

## Build và kiểm tra

```sh
npm test
npm run build
npm run preview
```

Bộ kiểm thử nằm trong `tests/`. Tệp mẫu `score-example.musicxml` và `tab-example.txt` có thể nhập trực tiếp ở Phòng soạn.

## Deploy trên Vercel

Đưa nội dung mã nguồn lên repository của bạn rồi nhập vào Vercel. Chọn preset **Vite**, dùng `npm ci` để cài, `npm run build` để build và `dist` làm thư mục đầu ra. Dự án không cần khóa API hoặc cơ sở dữ liệu. `vercel.json` chứa thiết lập build và các header sử dụng trên Vercel. Chọn gói Hobby nếu dự án đủ điều kiện theo điều khoản của Vercel.

Mã nguồn có thể phục vụ trên hosting tĩnh hỗ trợ HTTPS. Nếu đổi gốc URL sang thư mục con, cần điều chỉnh đường dẫn tài nguyên, manifest và service worker. Bản dùng thử được triển khai qua ChatGPT Sites.

## Dùng thử nhanh

1. Chọn **Cài đặt đàn** để kiểm tra bố cục 17 hoặc 21 phím.
2. Mở **Chỉnh âm Kalimba**, cấp quyền, chờ đo nền rồi gảy một nốt.
3. Mở bản mẫu **Sớm trong vườn**, nghe một lượt và chuyển sang **Chờ đúng nốt**.
4. Ở **Soạn bản nhạc**, nhập tab hoặc tệp thử, kiểm tra nốt thiếu phím rồi lưu hoặc xuất MIDI/MusicXML.
5. Ở **Chuyển nhạc thành tab**, dán link HTTPS trực tiếp tới tệp MP3, WAV, MIDI hoặc MusicXML rồi **Mở liên kết**. Chọn mốc **Từ** và **Đến** trước khi **Lấy nốt đoạn chọn**. Nếu nguồn giới hạn truy cập từ trình duyệt, dùng tệp đã có quyền tải.
6. Với link YouTube, mở video rồi chọn **Ghi âm tab** trong Chrome hoặc Edge trên máy tính. Chọn tab video và chia sẻ âm thanh. Phát đoạn cần luyện, chọn **Dừng ghi**, đặt mốc **Từ** và **Đến** rồi chọn **Lấy nốt đoạn chọn** hoặc **Tải MP3 đoạn chọn**. Chỉ ghi nội dung bạn được phép sử dụng.
7. Đọc khuông theo từng ô. Số dưới nốt là số trên phím Kalimba. Dấu × báo cấu hình thiếu phím. Bấm nốt để xem vị trí tay hoặc mở **Chỉnh sửa từng nốt**.
8. Có nốt hiện dấu × thì mở **Tạo bản chơi được**, xem và nghe các nốt thay đổi. Chọn **Lưu bản riêng và luyện** khi muốn dùng phương án đó.
9. Bấm **Tạo hợp âm đệm** ở Phòng soạn hoặc Phòng luyện để chọn hợp âm theo giai điệu và đàn hiện tại. So sánh **Nghe giai điệu** với **Nghe có đệm**, sau đó lưu bản riêng để luyện và chỉnh âm lượng các lớp.
10. Dùng **Cài đặt đàn → Dữ liệu cá nhân** để sao lưu hoặc khôi phục tiến độ.

- [Kiến trúc](docs/ARCHITECTURE.md)
- [Giới hạn kỹ thuật](docs/LIMITS.md)
- [Kiểm thử](docs/TESTING.md)
- [Nguồn và giấy phép](docs/LICENSES.md)
