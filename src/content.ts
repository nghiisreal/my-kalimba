import {makeEvents, type Score} from './music.ts';

const topics = [
  ['Làm quen với Kalimba','acoustic','Cấu tạo và độ ngân','Thân gỗ cộng hưởng; mỗi phím kim loại là một lưỡi rung. Phần tự do dài hơn thường làm cao độ thấp hơn. C4 nằm gần giữa trên sơ đồ mặc định.','Gảy C4 nhẹ bằng đầu móng, nhấc ngón ra và chờ tiếng tắt. So sánh với E4 và G5.','C4:2 E4:2 G5:2 C4:2','Mục nào trực tiếp rung để tạo nốt?','Phím kim loại|Thân gỗ|Lỗ thoát âm','Phím rung trước; thân đàn làm âm vang rõ hơn.'],
  ['Cầm đàn và gảy phím','acoustic','Thả lỏng hai tay','Tựa đàn trên các ngón sau, giữ cổ tay trung tính. Mép móng lướt nhẹ qua đầu phím. Dằn xuống quá sâu làm tăng tiếng va.','Gảy lần lượt các phím ở hai phía, giữ hai vai thư giãn.','D4 E4 F4 G4 D4:2 E4:2','Tay nên làm gì sau khi gảy?','Nhấc ngón khỏi phím|Ép phím xuống|Giữ phím như piano','Rời phím để lưỡi kim loại rung tự do.'],
  ['Tên nốt và vị trí phím','reading','Từ Đô đến Si','Đô, Rê, Mi, Fa, Sol, La, Si tương ứng C, D, E, F, G, A, B. MIDI 69 là A4, chuẩn 440 Hz. C5 cao gấp đôi tần số C4.','Tìm C4 ở giữa và lần tay qua từng nốt của gam. Quan sát vị trí thay đổi qua lại.','C4 D4 E4 F4 G4 A4 B4 C5:2','Nốt nào cao hơn C4 một quãng tám?','C5|E4|C3','Từ C4 lên C5 là 12 nửa cung và tỷ số tần số 2:1.'],
  ['Đọc nốt chữ và nốt số','reading','Bậc âm và quãng tám','Ở tông C trưởng, 1–7 là C–B. 1′ là C5, 1̣ là C3 nếu lấy C4 làm mốc. Nốt số phụ thuộc tông, ký hiệu chữ có quãng tám chỉ cao độ cụ thể.','Chuyển qua lại giữa nốt số và chữ trước khi gảy câu dưới.','C4 E4 G4 C5 B4 G4 E4 C4:2','Trong C trưởng, ký hiệu 5 là nốt nào?','Sol|Fa|La','Bậc 5 của C trưởng là Sol, ký hiệu G.'],
  ['Đọc khuông nhạc','reading','Khóa Sol và dòng phụ','Khóa Sol đặt G4 ở dòng thứ hai tính từ dưới. C4 nằm ở dòng phụ dưới khuông. Khóa Fa đặt F3 ở dòng thứ tư và thường dùng cho phần bass.','Mở khuông nhạc, đọc từng nốt từ dưới lên rồi kiểm tra với tab chữ.','C4 E4 G4 B4 D5 F5 E5 C5:2','Trong khóa Sol, nốt ở dòng thứ hai từ dưới là gì?','G4|F4|G5','Vòng khóa Sol quấn quanh dòng thứ hai, nốt G4.'],
  ['Trường độ và dấu lặng','rhythm','Nốt dài, nốt ngắn','Trong nhịp 4/4, nốt tròn có 4 phách, trắng 2, đen 1, móc đơn ½, móc kép ¼. Chấm dôi cộng một nửa giá trị. Dấu nối cộng trường độ cùng cao độ; dấu luyến chỉ cách nối câu.','Gảy ở đầu nốt, tiếp tục đếm khi nốt ngân. Ở dấu lặng, chờ hoặc chặn nhẹ nếu cần ngắt tiếng.','C4:2 E4:0.5 F4:0.5 G4 0:1 G4:1.5 E4:0.5 C4','Nốt đen chấm dôi dài bao lâu?','1,5 phách|2 phách|0,5 phách','Một phách cộng một nửa phách bằng 1,5.'],
  ['Nhịp, phách và tiết tấu','rhythm','Phách mạnh và phân chia','Nhịp 2/4 có hai phách đen, 3/4 có ba, 4/4 có bốn với phách 3 mạnh vừa. Nhịp 6/8 có sáu móc đơn ghép thành hai nhóm ba. Đảo phách kéo trọng âm qua vị trí mạnh.','Vỗ phách đầu, đếm to các phách còn lại. Sau đó đặt một nốt vào tiếng “và” ngay sau phách 2.','C4 0:0.5 E4:0.5 G4:1.5 E4:0.5 C4:2 0:2','Cảm nhận 6/8 thường gom thành mấy phách lớn?','Hai|Ba|Sáu','Hai phách lớn, mỗi phách chia ba móc đơn.'],
  ['Phối hợp hai ngón cái','acoustic','Luân phiên và gảy cùng lúc','Vị trí trái/phải lấy từ thứ tự phím trên đàn. Phím giữa dùng ngón thuận và chuẩn bị ngón còn lại. Khi gảy hai phím ở hai phía, đặt hai ngón trước khi gảy.','Thực hành chậm từng cặp trái–phải. Cặp cuối gảy đồng thời nếu hai ngón đặt thuận.','D4 E4 F4 G4 A4 B4 D4+G4:2','Khi chuyển qua phím đối diện nên chuẩn bị lúc nào?','Trong lúc nốt trước ngân|Sau khi đã bỏ lỡ phách|Khi gảy mạnh hơn','Dịch chuyển ngón rảnh sớm giúp giữ nhịp.'],
  ['Đánh giai điệu đơn','melody','Đọc và chia câu','Giai điệu là chuỗi cao độ và trường độ nghe như một câu. Tìm điểm dừng tự nhiên trước khi luyện theo các nhóm 2–4 ô nhịp.','Nghe mẫu, ngân nga rồi gảy mỗi nhóm. Nối hai nhóm khi đã giữ được phách.','C4 E4 G4 E4 D4 F4 G4:2 A4 G4 E4 D4 C4:4','Nên chia câu theo dấu hiệu nào?','Điểm nghỉ và hướng giai điệu|Số phím trên đàn|Màu phím','Điểm nghỉ tạo ranh giới hữu ích để nối các cụm.'],
  ['Gam, quãng và tông nhạc','theory','Cung, nửa cung và dấu hóa','Gam trưởng có bước 2–2–1–2–2–2–1 nửa cung. Gam thứ tự nhiên 2–1–2–2–1–2–2. Ngũ cung trưởng C gồm C, D, E, G, A. Dấu bình hủy biến âm trong ngữ cảnh bản nhạc.','So sánh E–F với C–D. Chơi gam C trưởng rồi bỏ F và B để nghe ngũ cung trưởng.','C4 D4 E4 F4 G4 A4 B4 C5:2 C4 D4 E4 G4 A4 C5:2','E4 đến F4 là quãng bao nhiêu nửa cung?','1|2|3','Giữa E và F trong hệ 12 âm là một nửa cung.'],
  ['Hợp âm cơ bản','chord','Xây bộ ba','Hợp âm trưởng có 0, 4, 7 nửa cung từ âm gốc; thứ 0, 3, 7; giảm 0, 3, 6; tăng 0, 4, 8. Hợp âm sus4 thay bậc 3 bằng bậc 4; G7 thêm F.','Rải C rồi Am. Giữ G4 khi thấy nó làm nốt chung với hợp âm kế.','C4 E4 G4:2 A4 C5 E5:2 G4 B4 D5 F5','C trưởng gồm các nốt nào?','C–E–G|C–F–G|C–E♭–G','C–E là quãng ba trưởng; C–G là quãng năm đúng.'],
  ['Chuyển hợp âm','chord','Giữ nốt chung','I thường tạo cảm giác ổn định, IV chuyển động, V tạo lực trở về I. Tìm các nốt chung và chọn đảo hợp âm để hạn chế nhảy xa.','Luyện C–G–Am–F, đặt ngón cho âm gốc tiếp theo ở phách cuối.','C4 E4 G4 G4 G4 B4 D5 D5 A4 C5 E5 E5 F4 A4 C5 C5','C và Am có nốt nào chung?','C và E|G và A|D và F','C có C E G; Am có A C E.'],
  ['Rải hợp âm','chord','Rải đi lên và đi xuống','Rải hợp âm là phát các nốt thành phần theo thứ tự. Đặt nốt bass ở phách chính rồi đổi hướng để nối câu.','Rải C4–G4–E5–G4. Lặp lại với độ mạnh tương tự giữa hai tay.','C4 G4 E5 G4 C4 E4 G4 C5','Gảy hợp âm từng nốt lần lượt được gọi là gì?','Rải hợp âm|Chuyển tông|Dấu nối','Các nốt hợp âm xuất hiện lần lượt theo mẫu.'],
  ['Đệm nhạc cơ bản','accompany','Bass, hợp âm và khoảng trống','Phần đệm hỗ trợ nhịp và chức năng hòa âm. Nốt bass thường là gốc hoặc là nốt của hợp âm trong bản đảo. Bass và hợp âm có thể xen kẽ.','Bắt đầu một nốt bass mỗi ô. Khi ổn định, thêm nốt hợp âm ở các phách sau.','C4 G4 E5 G4 G4 D5 B5 D5','Phách đầu có thể bắt đầu bằng nốt nào của hợp âm?','Nốt gốc|Bất cứ nốt ngoài tông|Chỉ nốt cao nhất','Nốt gốc dựng nền vững khi học mẫu mới.'],
  ['Kết hợp bass và giai điệu','accompany','Giữ rõ đường giai điệu','Chọn bass thấp nhất phù hợp cấu hình. Nếu hai nốt cùng phía và cách xa, có thể gảy lệch rất nhẹ hoặc lược bass trong bản tự phối.','Chơi riêng giai điệu rồi thêm bass ở phách đầu. Nghe xem nốt cao có còn rõ.','C4+E5 D5 C5 B4 G4+D5 C5 B4 G4','Khi giai điệu đã đủ rõ, nên đặt bass thế nào?','Vừa đủ đỡ giai điệu|Luôn mạnh hơn nốt cao|Gảy ở mọi móc kép','Bass nên hỗ trợ câu và nhịp, chừa chỗ cho nốt chính.'],
  ['Đệm hát','sing','Tách nhịp đệm và lời','Gõ nhịp khi hát trước, rồi thay gõ bằng nốt bass. Chọn tông theo quãng giọng và kiểm tra các nốt khóa của cây đàn.','Hát bằng âm “la” và gảy bass đều; vào lời sau khi đã đếm một ô chuẩn bị.','C4:2 G4:2 G4:2 D5:2 A4:2 E5:2 F4:2 C5:2','Nên thêm phần nào vào bản đệm hát trước?','Bass đơn giản|Rải móc kép dày|Glissando liên tục','Bass ở phách rõ giúp giữ nhịp dưới lời hát.'],
  ['Hòa âm nâng cao','theory','Đảo hợp âm và giải quyết','Khi âm thấp nhất là bậc 3 hoặc bậc 5, ta có hợp âm đảo. Trong G7 → C, B thường lên C và F thường xuống E. Nốt ngoài hợp âm có thể là nốt chuyển tiếp.','Gảy B–C ở giọng trên, F–E ở giọng dưới, rồi nghe hai bè cùng nhau.','G4+B4+F5:2 C4+C5+E5:2 E4+G4+C5:2 C4+E4+G4:2','Trong G7 về C, F thường đi đâu?','Xuống E|Lên F♯|Xuống B','F xuống E là một trong hai chuyển động giải quyết đặc trưng.'],
  ['Cảm âm','ear','Cao độ tương đối','So sánh với một nốt tham chiếu, hát lại hướng lên/xuống, rồi xác định khoảng cách. Nốt được nhận ra đáng tin cậy hơn khi nghe lại trong ngữ cảnh.','Nghe C4, sau đó mỗi cặp. Nhẩm quãng trước khi nhìn tên nốt.','C4 E4 C4 G4 C4 C5:2','Tập cảm âm tương đối cần gì?','Một nốt tham chiếu|Khả năng cao độ tuyệt đối|Chỉ nốt cao','Nốt tham chiếu tạo mốc để nhận hướng và độ rộng.'],
  ['Tự tìm nốt bài hát','ear','Từ câu ngắn đến bản nhạc','Cắt theo câu, hát lại một cụm, tìm nốt đầu và các nốt kết. Ghi cao độ trước, thêm trường độ và phách sau, kiểm lại bằng cách nghe xen kẽ.','Nghe đoạn mẫu, che tab và gõ tiết tấu trước. Gõ lại theo metronome rồi ghi nốt.','G4 E4 G4 A4 G4 E4 D4:2 C4:2','Khi đã xác định nốt, nên kiểm tra phần nào tiếp?','Trường độ và vị trí phách|Độ bóng bàn phím|Tên file âm thanh','Cùng chuỗi nốt có thể tạo các giai điệu khác nhau vì tiết tấu.'],
  ['Kỹ thuật biểu diễn','acoustic','Kiểm soát tiếng gảy','Dùng đầu móng lướt, tránh vai căng. Chặn âm bằng ngón đặt nhẹ lên phím rung. Vuốt hợp âm qua phím gần nhau, chuẩn bị ở phách trước.','Luân phiên gảy nhẹ và vừa; dùng chặn âm trước dấu lặng. Dừng khi ngón bị đau.','C4 E4 G4 0 C5 G4 E4 C4','Khi chặn âm, ngón nên làm gì?','Chạm nhẹ phím đang rung|Bẻ phím lên|Đẩy phím thật sâu','Tiếp xúc nhẹ làm rung động tắt nhanh.'],
  ['Chơi đàn có cảm xúc','melody','Tạo câu và tương phản','Chọn một nốt đỉnh câu, tăng dần lực vừa đủ rồi thu nhỏ ở câu kết. Hơi chậm cuối câu có thể phù hợp khi chơi độc tấu. Tránh đổi nốt hoặc nhịp ngẫu nhiên.','Chơi đều một lượt rồi chơi lại với đỉnh ở A4. Thu âm để nghe chênh lệch.','C4 D4 E4 G4 A4:2 G4 E4 D4 C4:3','Có thể tạo điểm nhấn bằng yếu tố nào?','Cường độ và độ ngân|Nốt ngẫu nhiên|Đổi tông ở mọi phách','Tương phản có chủ đích làm rõ câu mà vẫn giữ giai điệu.'],
  ['Tự chuyển soạn bài hát','compose','Chuyển tông và kiểm tra tầm','Thử dịch mọi nốt cùng số nửa cung để giữ nguyên quãng. Đổi quãng tám từng nốt có thể thay đường nét, vì vậy cần nghe và xác nhận.','Nhập câu mẫu, tìm tông vừa đàn rồi so sánh trước và sau. Kiểm tra cả các nốt bị thiếu.','C4 E4 G4 B4 C5 G4 E4 C4','Dịch mọi nốt cùng số nửa cung giữ nguyên gì?','Khoảng cách giữa các nốt|Mọi tên nốt|Tần số gốc','Chênh lệch số bán âm giữa hai nốt không đổi.'],
  ['Ứng tấu và biểu diễn','melody','Tạo biến tấu và trình diễn','Lấy một mô-típ ngắn, lặp và đổi một yếu tố. Kết câu về bậc ổn định khi hòa âm về chủ âm. Lên kế hoạch vào bài, chuyển đoạn và kết bài.','Chơi mẫu, thay hai nốt cuối ở lượt hai. Thu âm trọn lượt ba và nghe xem câu kết rõ chưa.','C4 E4 G4 E4 C4 E4 A4 G4 F4 D4 E4 D4 C4:4','Để bắt đầu ứng tấu nên lấy gì làm mốc?','Một mô-típ ngắn và vòng hòa âm|Thật nhiều nốt xa lạ|Mỗi phách một tông','Giữ vật liệu quen để người nghe nhận ra mối liên hệ giữa các câu.'],
] as const;

const independent = [
  ['So sánh hai vùng âm','Gảy C4 và C5 cách nhau bốn phách. Dùng chỉnh âm kiểm tra tỷ lệ tần số xấp xỉ 2:1.'],
  ['Gảy nhẹ, gảy vừa','Thu hai lượt cùng một câu ở lực nhẹ và vừa. Nghe tiếng va rồi thử thay góc móng.'],
  ['Tìm nốt cùng tên','Tìm E4, E5, E6 ở ba vị trí. Dùng sơ đồ kiểm tra thứ tự cao độ.'],
  ['Đổi ký hiệu','Viết 1 3 5 1′ thành chữ và gảy ngược. Tự làm thêm một chuỗi có 2′.'],
  ['Dòng kẻ phụ','Vẽ khuông khóa Sol, đặt C4, D4 và E4. Kiểm tra bằng chế độ khuông.'],
  ['Trường độ và phách ba','Đếm ba nốt kéo dài nửa phách trong một phách. Đọc dấu nhắc lại như lệnh trở về đầu đoạn.'],
  ['Giữ nhịp khi có dấu lặng','Chơi một ô 3/4, bỏ nốt ở phách 2 và vẫn đếm thành tiếng. Chuyển sang 6/8 và nhấn 1, 4.'],
  ['Bắt đầu bằng tay còn lại','Chọn hai nốt đối diện. Lặp theo thứ tự trái–phải rồi phải–trái, kiểm tra vai và cổ tay.'],
  ['Ghi một câu bốn ô','Tự tạo câu kết bằng C4. Nghe bản thu và đánh dấu chỗ cần thở.'],
  ['Gam thứ tương đối','Chơi A4–B4–C5–D5–E5–F5–G5–A5. So sánh âm kết A với âm kết C.'],
  ['So sánh trưởng và thứ','Nghe C và Cm trong phòng hợp âm. Xác định nốt nào khác và kiểm tra phím thăng giáng cần có.'],
  ['Chọn nốt chung','Tìm vị trí C5 và E5 dùng được trong C và Am. Luyện chuyển liên tục 4 vòng ở 52 BPM.'],
  ['Đổi hướng rải','Bắt đầu bằng bass rồi thử 1–3–2–3 trong bộ ba. Giữ nhịp khi đổi vị trí.'],
  ['Đổi kiểu đệm','Chơi cùng vòng hòa âm bằng bass đơn và rải hợp âm; chọn một cách để đệm lời ngân.'],
  ['So sánh hai bản thu','Thu giai điệu riêng và bản thêm bass ở phách đầu. Kiểm tra nốt đỉnh ở cả hai bản.'],
  ['Tìm tông vừa giọng','Ngân câu đầu ở hai cao độ, đánh dấu cao nhất và thấp nhất. Kiểm tra tông thích hợp trên đàn.'],
  ['Xếp một thế đảo','Chọn E thấp nhất rồi thêm G và C. So sánh cảm giác kết với C ở bass.'],
  ['Nhớ hướng trước khi đoán quãng','Nghe cặp nốt, hát lại và chọn hướng. Sau đó tìm nốt thứ hai trên đàn từ nốt tham chiếu.'],
  ['Chép một mô-típ','Tự thu một câu ngắn, tìm từng nốt và ghi tab. Nghe xen kẽ bản gốc và bản nhập.'],
  ['Thực hành chặn âm','Đặt dấu lặng sau một nốt ngân. Thu lại hai cách chặn và thả tự nhiên để so sánh.'],
  ['So sánh bản đều và bản có sắc thái','Nghe hai bản thế hiện trong phòng biểu cảm. Chọn nốt đỉnh và thu một bản theo cách của bạn.'],
  ['Lưu hai phương án chuyển soạn','Lưu bản gốc và bản chuyển tông riêng. So sánh từng câu và kiểm lại nốt đồng thời.'],
  ['Tự chấm lượt biểu diễn','Thu cả bài, nghe các điểm chuyển đoạn, ghi lại ô nhịp cần luyện và biểu diễn lần nữa.']
] as const;

export const categories: Record<string,string> = {acoustic:'Kỹ thuật',reading:'Đọc nốt',rhythm:'Nhịp & phách',melody:'Giai điệu',theory:'Nhạc lý',chord:'Hợp âm',accompany:'Đệm nhạc',sing:'Đệm hát',ear:'Cảm âm',compose:'Chuyển soạn'};
export const course=topics.map((t,i)=>({level:i+1,title:t[0],topic:t[1],lessons:[
  {id:`${i+1}-1`,title:t[2],theory:t[3],practice:t[4],events:makeEvents(t[5]),question:t[6],options:t[7].split('|'),explain:t[8]},
  {id:`${i+1}-2`,title:independent[i][0],theory:t[3],practice:independent[i][1],events:makeEvents(t[5]),question:t[6],options:t[7].split('|'),explain:t[8]}
]}));
export const originalScores:Score[] = [
  {id:'som-trong-vuon',title:'Sớm trong vườn',artist:'Bài mẫu Kalimba Academy',bpm:72,meter:'4/4',key:'C',grade:'Cơ bản',genre:'Giai điệu',source:'Sáng tác cho giáo trình · CC0',verified:true,events:makeEvents('C4 E4 G4 E4 D4 F4 G4:2 E4 G4 A4 G4 E4 D4 C4:2')},
  {id:'mua-ben-hien',title:'Mưa bên hiên',artist:'Bài mẫu Kalimba Academy',bpm:66,meter:'3/4',key:'C',grade:'Cơ bản',genre:'Waltz',source:'Sáng tác cho giáo trình · CC0',verified:true,events:makeEvents('C4 E4 G4 D4 F4 A4 G4 E4 D4 C4:3 E4 G4 C5 D5 B4 G4 E4 D4 C4:4')},
  {id:'vong-ballad',title:'Vòng Ballad C – G – Am – F',artist:'Bài tập đệm nhạc',bpm:64,meter:'4/4',key:'C',grade:'Trung cấp',genre:'Ballad',source:'Bài tập Kalimba Academy · CC0',verified:true,events:makeEvents('C4 G4 E5 G4 G4 D5 B5 D5 A4 E5 C5 E5 F4 C5 A5 C5')},
  {id:'anh-trang',title:'Ánh trăng qua cửa',artist:'Bài mẫu Kalimba Academy',bpm:80,meter:'6/8',key:'C',grade:'Trung cấp',genre:'Giai điệu',source:'Sáng tác cho giáo trình · CC0',verified:true,events:makeEvents('G4:0.5 E4:0.5 D4:0.5 C4:1.5 E4:0.5 G4:0.5 A4:0.5 G4:1.5 C4+E4:1.5 D4:0.5 E4:0.5 F4:0.5 C4:3')},
  {id:'chau-oi',title:'Cháu ơi',artist:'Họa tiết ngũ cung',bpm:74,meter:'2/4',key:'C',grade:'Cơ bản',genre:'Ngũ cung',source:'Sáng tác cho giáo trình · CC0',verified:true,events:makeEvents('G4:0.5 E4:0.5 G4 A4 G4 E4:0.5 D4:0.5 C4 C4:2')},
];
export const chords = [
  {name:'C',root:0,intervals:[0,4,7],type:'Trưởng',next:'G'}, {name:'Dm',root:2,intervals:[0,3,7],type:'Thứ',next:'G'},
  {name:'Em',root:4,intervals:[0,3,7],type:'Thứ',next:'Am'}, {name:'F',root:5,intervals:[0,4,7],type:'Trưởng',next:'G'},
  {name:'G',root:7,intervals:[0,4,7],type:'Trưởng',next:'C'}, {name:'Am',root:9,intervals:[0,3,7],type:'Thứ',next:'F'},
  {name:'Bdim',root:11,intervals:[0,3,6],type:'Giảm',next:'C'}, {name:'G7',root:7,intervals:[0,4,7,10],type:'Dominant 7',next:'C'},
  {name:'Csus4',root:0,intervals:[0,5,7],type:'Sus4',next:'C'}, {name:'C+',root:0,intervals:[0,4,8],type:'Tăng',next:'F'},
  {name:'Cm',root:0,intervals:[0,3,7],type:'Thứ',next:'G'}
];
export const progressions=[['I – V – vi – IV',['C','G','Am','F']],['I – vi – IV – V',['C','Am','F','G']],['ii – V – I',['Dm','G','C']],['vi – IV – I – V',['Am','F','C','G']],['I – IV – V – I',['C','F','G','C']]] as const;
export const styles=[
  ['Block Chord','Gảy đồng thời ở phách đầu; có thể vuốt nhanh qua các phím liền nhau.','1 — — —','4/4'],
  ['Broken Chord','Gảy theo thứ tự gốc – bậc ba – bậc năm – bậc ba.','1 2 3 4','4/4'],
  ['Bass – Chord','Gảy bass ở phách 1 rồi chụm các nốt trên ở phách 2 và 4.','1 2 — 4','4/4'],
  ['Arpeggio','Rải nhịp đều; tăng tốc sau khi các ngón gảy cân bằng.','1 và 2 và 3 và 4 và','4/4'],
  ['Ballad','Đặt bass rõ ở phách đầu; rải nốt còn lại nhẹ hơn.','1 2 3 4','4/4'],
  ['Bolero','Giữ bass ở 1 và 3, rải nhẹ ở các phách xen.','1 và 2 và 3 và 4 và','4/4'],
  ['Waltz','Nhấn bass phách 1. Hai phách đệm tiếp theo nhẹ và đều.','1 2 3','3/4'],
  ['Slow Rock','Cảm nhận hai phách lớn. Rải lần lượt từng nhóm ba móc đơn.','1 2 3 · 4 5 6','6/8'],
  ['Pop','Bass phách đầu và nốt đệm vào sau phách 2 để tạo nhấn lệch.','1 (2) và 3 4','4/4'],
  ['Minimalist','Chỉ giữ một nốt bass mỗi ô để chừa chỗ cho giọng hát.','1 — — —','4/4'],
  ['Fingerstyle','Tách bass, giai điệu cao và nốt hòa âm; tập từng lớp trước.','1 2 3 4','4/4'],
  ['Emotional','Giảm lực ở cuối ô, lắng nghe cách nốt trên ngân qua dấu nghỉ.','1 — 3 —','4/4']
] as const;
