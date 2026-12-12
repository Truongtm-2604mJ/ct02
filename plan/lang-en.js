// Từ điển Việt → English cho chế độ English. Không dùng ở chế độ Tiếng Việt.
// EN: nguyên văn một đoạn chữ hiển thị (số được thay bằng #, #1 #2 để đổi thứ tự) → bản tiếng Anh.
// FRAG: quy tắc thay từng phần khi không có nguyên câu (câu ghép có tên do người dùng tự đặt, câu ít gặp).
export const EN = {
  // ----- chung -----
  'Quản lý': 'Manager', 'Chi tiêu': 'Spending', 'Kế hoạch': 'Plan', 'Cài đặt': 'Settings', 'Giao diện': 'Appearance',
  'Hôm nay': 'Today', 'Tuần': 'Week', 'Tuần #': 'Week #', 'Tuần # / #': 'Week # / #', '# tuần': '# weeks', 'Cuộc sống': 'Life', 'Nhật ký': 'Diary',
  'Lưu': 'Save', 'Hủy': 'Cancel', 'Xóa': 'Delete', 'Sửa': 'Edit', 'Đồng ý': 'OK', 'Đã hiểu': 'Got it', 'Khôi phục': 'Restore', 'Kết nối': 'Connect', 'Tải lại': 'Reload', 'Thử lại': 'Retry',
  '← Quay lại': '← Back', 'Ngày trước': 'Previous day', 'Ngày sau': 'Next day', 'Ghi chú': 'Notes', 'Mô tả': 'Description', 'Màu': 'Color', 'Tên': 'Name', 'Nhóm': 'Group', 'Loại': 'Type', 'Mục': 'Item', 'Năm': 'Year', 'Tháng': 'Month', 'Ngày': 'Date', 'Số tuần': 'Weeks', 'Các tuần': 'Weeks',
  'Công ty': 'Work', 'Cá nhân': 'Personal', 'Xanh: công ty': 'Blue: work', 'Cam: cá nhân': 'Orange: personal',
  'Bắt đầu': 'Start', 'Kết thúc': 'End', 'Đích': 'Target', 'Hiện tại': 'Current', 'Đã kết thúc': 'Ended', 'Hoàn thành': 'Done', 'Đang chạy': 'Running',
  'Đang lưu…': 'Saving…', 'Đang kiểm tra…': 'Checking…', 'Đang đồng bộ…': 'Syncing…', 'Đang tải…': 'Loading…', 'Đang lưu...': 'Saving...', 'Đang kiểm tra...': 'Checking...', 'Đang tạo...': 'Creating...', 'Đang tạo sheet...': 'Creating sheet...', 'Đang tải': 'Loading',
  'Đã lưu': 'Saved', 'Đã xóa': 'Deleted', 'Đã xóa hẳn': 'Permanently deleted', 'Đã chuyển vào thùng rác': 'Moved to trash', 'Đã kết nối': 'Connected', 'Chưa kết nối': 'Not connected', 'Chưa kết nối.': 'Not connected.', 'Chỉ lưu trong máy': 'Saved on this device only', 'Chờ gửi': 'Waiting to send', 'Chưa đồng bộ': 'Not synced', 'Đã đồng bộ': 'Synced', 'chưa lần nào': 'never', 'có thay đổi chưa gửi': 'unsent changes',
  'Cần có mạng.': 'Internet connection needed.', 'Cần có mạng và đã kết nối.': 'Internet connection and a connected code needed.', 'Không có mạng.': 'No internet connection.',
  // ----- Chi tiêu: nhập -----
  'Số tiền (nghìn đồng)': 'Amount (thousand VND)', '(nghìn đồng)': '(thousand VND)', 'vd # = #đ': 'e.g. # = #đ', 'Chi (−)': 'Spend (−)', 'Thu (+)': 'Income (+)', 'Chuyển ⇄': 'Transfer ⇄', 'Trừ từ tài khoản': 'Deduct from account', 'Cộng (+)': 'Add (+)', 'Trừ (−)': 'Deduct (−)', 'Chuyển giữa # tài khoản': 'Transfer between # accounts',
  'Ghi chú ': 'Notes ', 'vd Đổ lọ Tự do': 'e.g. Top up Free jar', 'Chuyển khoản chỉ đổi số dư tài khoản, không tính vào chi tiêu hay các lọ.': 'A transfer only changes account balances. It does not count as spending or affect the jars.',
  'Chưa kết nối vẫn nhập được; các khoản sẽ được lưu trong máy và gửi sau khi bạn kết nối.': 'You can still enter items while not connected. They are stored on this device and sent after you connect.',
  'Mã kết nối chi tiêu': 'Spending connection code', 'Mã kết nối': 'Connection code', 'Dán mã từ menu Chi tiêu → Mã kết nối cho điện thoại': 'Paste the code from the Spending menu → Connection code for phone', 'Dán mã từ menu Kế hoạch → Mã kết nối cho điện thoại': 'Paste the code from the Plan menu → Connection code for phone',
  'Mã không đúng. Mã có dạng https://script.google.com/.../exec#khóa': 'Invalid code. A code looks like https://script.google.com/.../exec#key', 'Kết nối được. Bấm Đồng bộ ngay để gửi dữ liệu.': 'Connected. Tap Sync now to send your data.',
  'Chi tiết từng mục': 'Details by category', 'Chi theo mục: kỳ này và kỳ trước': 'Spending by category: this period and last', 'Mỗi lọ: phân bổ và đã chi': 'Each jar: allocated and spent', 'Thu, chi và tiết kiệm (lọ DH) theo kỳ': 'Income, spending and savings (DH jar) by period', 'Lũy kế từ tháng đầu': 'Cumulative since the first month', 'Lịch sử trên Google Sheets': 'History on Google Sheets', '(bấm để xem từng khoản)': '(tap to see each item)',
  'Số dư các lọ': 'Jar balances', 'Chia vào các lọ (nghìn đồng)': 'Split into jars (thousand VND)', 'Lưu chia lọ': 'Save jar split', 'Lưu lương': 'Save salary', 'Lưu số dư': 'Save balances', 'Lưu vào quỹ': 'Save to fund', 'Đặt số dư': 'Set balances', 'Ngày chi': 'Spending date', 'Tên quỹ mới': 'New fund name', 'Tạo quỹ': 'Create fund', '+ Quỹ': '+ Fund', 'Chưa có quỹ nào, bấm + Quỹ': 'No funds yet. Tap + Fund', 'vd Quỹ lớp, Du lịch': 'e.g. Class fund, Travel',
  'Mỗi quỹ có một sheet riêng tên "Quỹ …", quản lý tách biệt, không tính vào các lọ hay bảng tuần.': 'Each fund has its own sheet named "Quỹ …", managed separately and not counted in the jars or the weekly tables.',
  'Ghi vào sheet Lương, ở các ô Lương / Thưởng của tháng đã chọn. Cùng loại sẽ được cộng dồn.': 'Writes into the Lương sheet, in the Salary / Bonus cells of the selected month. The same type is added up.',
  'Tính cho tháng đã chọn ở trên. Để trống = giữ nguyên số hiện có. Nhập lại sẽ': 'Applies to the month selected above. Leave empty to keep the current value. Entering again will', 'thay': 'replace', 'số cũ, không cộng dồn. Lọ # là phần còn lại, sheet tự tính.': 'the old value, not add to it. Jar # is the remainder, calculated by the sheet.',
  'Nhập số dư thật hiện có trong mỗi tài khoản (để trống = giữ nguyên). Từ lúc này app cộng/trừ các khoản chi, lương và chuyển khoản.': 'Enter the real balance of each account (leave empty to keep it). From now on the app adds/subtracts spending, salary and transfers.',
  'Số dư ban đầu (nghìn đồng, có thể bỏ trống)': 'Opening balance (thousand VND, optional)', 'Mang số dư tháng cũ sang': 'Carry over last month\'s balance', 'Tên sheet': 'Sheet name', 'Tạo sheet': 'Create sheet', 'Thứ # đầu tiên của sheet': 'First day (Monday) of the sheet',
  'Bước # · Nhập lương, rồi chia vào các lọ': 'Step # · Enter salary, then split it into jars', 'Bước # · Tạo sheet tuần mới': 'Step # · Create a new week sheet',
  'Số dư tháng mới = số dư tháng trước (đã mang sang ở bước #) + lương mới.': 'New month balance = last month\'s balance (carried over in step #) + new salary.',
  'Số dư cuối sheet trước điền vào dòng Sd của sheet Lương; hàng Sd Tuần # của sheet mới nối với dòng Tổng của Lương tháng đó (nhớ nhập chia lọ).': 'The previous sheet\'s closing balance goes into the Sd row of the Lương sheet; the Sd Tuần # row of the new sheet links to that month\'s Tổng row in Lương (remember to enter the jar split).',
  'Đầu tháng, khi có lương: Thứ # gần ngày # nhất là tuần đầu của tháng mới, kéo dài #–# tuần. Bước này cũng tạo dòng của tháng trong sheet Lương và mang số dư tháng trước sang.': 'Start of month, when salary arrives: the Monday closest to day #2 of the month is the first week of the new month, lasting #3–#4 weeks. This step also creates the month\'s row in the Lương sheet and carries over last month\'s balance.',
  'Lọ #': 'Jar #', 'Lọ # Cần thiết': 'Jar # Essentials', 'Lọ # DH': 'Jar # DH', 'Lọ # Giáo dục': 'Jar # Education', 'Lọ # Tự do': 'Jar # Free', 'Lương #': 'Salary #',
  'Nhà': 'Housing', 'TD': 'Free', 'GD': 'Family', 'SXKD': 'Business', 'Linh tinh': 'Misc', 'Lương': 'Salary', 'Thưởng': 'Bonus', 'Nước': 'Water', 'Tết': 'Tet', 'Sinh nhật': 'Birthday',
  'Chưa có khoản nào.': 'No items yet.', 'Chưa có dữ liệu. Bấm Tải lại khi có mạng.': 'No data yet. Tap Reload when online.', 'Chưa có dữ liệu. Kết nối và bấm Tải lại.': 'No data yet. Connect and tap Reload.', 'Bấm Tải lại để xem.': 'Tap Reload to view.', 'Kết nối và bấm Tải lại để xem.': 'Connect and tap Reload to view.',
  'Vừa gửi từ máy này': 'Just sent from this device', 'Gửi ngay': 'Send now',
  // ----- Kế hoạch: chung -----
  'Kế hoạch (Hôm nay)': 'Plan (Today)', 'Cài đặt kế hoạch': 'Plan settings', 'Dữ liệu của bạn': 'Your data', 'Thiết lập': 'Setup', 'Nhắc việc': 'Reminders', 'Google Sheet (hai chiều)': 'Google Sheet (two-way)',
  'Kế hoạch được lưu ngay trong điện thoại, dùng được khi không có mạng. Khi có mạng, app đồng bộ hai chiều với Google Sheet: sửa ở đâu cũng được, bản sửa sau cùng thắng.': 'Your plan is stored on this phone and works offline. When online, the app syncs both ways with Google Sheet: edit anywhere, the latest edit wins.',
  'Nếu gỡ app hoặc xóa dữ liệu trình duyệt, dữ liệu trong máy sẽ mất. Hãy giữ file sao lưu ở nơi khác (Drive, email cho chính mình).': 'If you uninstall the app or clear browser data, the data on this device is lost. Keep the backup file elsewhere (Drive, email to yourself).',
  'Đồng bộ với Sheet lần cuối:': 'Last sync with Sheet:', 'Sao lưu file lần cuối:': 'Last file backup:', 'Xuất file sao lưu': 'Export backup file', 'Nhập từ file': 'Import from file', 'Đồng bộ ngay': 'Sync now', 'Khôi phục từ Sheet': 'Restore from Sheet', 'Sao lưu': 'Back up',
  'Tự đồng bộ sau mỗi lần thay đổi (khi có mạng)': 'Auto-sync after every change (when online)', 'Khôi phục thay toàn bộ dữ liệu trong máy bằng bản sao lưu đầy đủ trên Sheet. Dùng khi đổi máy hoặc mất dữ liệu.': 'Restore replaces all data on this device with the full backup on the Sheet. Use it when changing phones or after data loss.',
  'Một khối (phút)': 'One block (minutes)', 'Ngưỡng đạt công ty mặc định (%)': 'Default work pass threshold (%)', 'Ngưỡng đạt cá nhân mặc định (%)': 'Default personal pass threshold (%)', 'Tối rảnh từ (mặc định)': 'Evening free from (default)', 'Mở app vào': 'Open the app on',
  'Áp dụng cho chu kỳ tạo mới. Chu kỳ đang chạy sửa ở tab # tuần.': 'Applies to newly created cycles. Edit the running cycle in the # weeks tab.', 'Đổi độ dài khối chỉ áp dụng cho việc tạo hoặc sửa từ nay về sau.': 'Changing the block length only applies to items created or edited from now on.',
  'Thông báo đúng giờ làm việc sẽ có khi đóng gói thành app Android (APK). Bản chạy trên trình duyệt chưa gửi được thông báo nền một cách đáng tin cậy.': 'Exact-time reminders will be available once this is packaged as an Android app (APK). The browser version cannot send background notifications reliably.',
  'Bạn chưa sao lưu lần nào. Nên sao lưu.': 'You have never backed up. A backup is recommended.', 'Không có bài nào khớp "khong co tu nay".': 'No entries match "khong co tu nay".',
  // ----- Hôm nay -----
  'Biết ơn:': 'Grateful for:', 'Hôm nay mình biết ơn…': 'Today I am grateful for…', 'Hôm nay mình…': 'Today I…', 'Một câu về hôm nay': 'One sentence about today', 'Tối rảnh từ': 'Evening free from', 'Ý tưởng, vướng mắc, việc cần nhớ…': 'Ideas, obstacles, things to remember…', 'Về hôm nay': 'About today', 'Hôm nay ·': 'Today ·', 'Hôm nay · Tuần #/#': 'Today · Week #/#',
  'Có # mục gợi ý từ kế hoạch tuần, chưa tạo.': 'There are # suggested items from the weekly plan, not created yet.', 'Xem và chọn': 'Review and choose', 'Gợi ý từ kế hoạch tuần': 'Suggest from weekly plan', 'Gợi ý kế hoạch tuần từ nhiệm vụ # tuần': 'Suggest the weekly plan from the # week tasks', 'Gợi ý cho tuần #': 'Suggestions for week #',
  'Chưa có việc': 'No items', 'Chưa có việc.': 'No items.', '+ Thêm việc': '+ Add item', 'Đánh giá': 'Rate', 'Chưa đánh giá': 'Not rated yet', 'Đánh giá kết quả': 'Rate the result', 'Bỏ đánh giá': 'Clear rating', 'Lưu đánh giá': 'Save rating', 'Làm được gì, chưa được gì, vì sao?': 'What worked, what didn\'t, and why?', 'Chọn một mức %': 'Choose a %', 'Đã lưu đánh giá #%': 'Saved rating #%', 'Đã lưu đánh giá': 'Saved rating',
  'Chạm vòng tròn để tô khối giờ bạn đã dùng. Việc này không ảnh hưởng điểm.': 'Tap a circle to mark the time blocks you used. This does not affect the score.',
  'Cả tuần:': 'This week:', 'Xem tuần': 'View week', 'Đến tab # tuần': 'Go to the # weeks tab', 'Hãy tạo chu kỳ ở tab': 'Create a cycle in tab', ', rồi thêm mục tiêu và nhiệm vụ. Việc mỗi ngày sẽ tự điền từ đó.': ', then add goals and tasks. Daily items will be suggested from there.',
  'Cuối tuần, không có việc công ty.': 'Weekend, no work items.', 'Trùng giờ với': 'Overlaps with', 'Trùng giờ với:': 'Overlaps with:', 'Thêm việc ngày': 'Add daily item', 'Đã thêm việc': 'Item added', 'Lấy giờ từ cấp trên': 'Take time from parent', 'Chưa có chu kỳ': 'No cycle yet', 'Chưa có chu kỳ # tuần': 'No # week cycle yet',
  'Ngày này nằm ngoài chu kỳ "': 'This date is outside the cycle "', 'Trước chu kỳ': 'Before the cycle', 'Sau chu kỳ': 'After the cycle',
  // ----- điểm số -----
  'Đã đạt mục tiêu': 'Target reached', 'Chưa đạt mục tiêu': 'Target not reached', 'Đang đạt mục tiêu': 'On track', 'Đang chậm so với mục tiêu': 'Behind target', 'Cách tính điểm': 'How scoring works', 'Giải thích cách tính điểm': 'Explain how scoring works',
  '#/# việc xong · #%': '#/# items done · #%', 'Mục tiêu #% = #/# việc': 'Target #% = #/# items', 'Mục tiêu #% = #/# việc · cần hoàn thành thêm # việc': 'Target #% = #/# items · # more to complete', 'Mục tiêu #/#': 'Target #/#', 'Công ty · ngưỡng #%': 'Work · threshold #%', 'Cá nhân · ngưỡng #%': 'Personal · threshold #%',
  'Mục tiêu hoàn thành:': 'Goals completed:', 'Việc ngày xong:': 'Daily items done:', 'Việc ngày xong: #/# (#%)': 'Daily items done: #/# (#%)', 'Ngày đã xong:': 'Days done:', '#/# ngày xong': '#/# days done', '#/# ngày xong · bước #/#': '#/# days done · step #/#', '#/# việc ngày xong': '#/# daily items done', '#/# xong': '#/# done', 'Tuần #: #/# việc xong': 'Week #: #/# items done', 'Sức khỏe · #/# việc ngày xong': 'Health · #/# daily items done',
  '# tuần đạt / # tuần đã xét': '# weeks passed / # weeks reviewed', 'Công ty: #% · # tuần đạt': 'Work: #% · # weeks passed', 'Cá nhân: #% · # tuần đạt': 'Personal: #% · # weeks passed',
  'Điểm nhóm Công ty = số việc ngày được đánh giá đúng #% chia cho số việc ngày đã lên kế hoạch. Chỉ đánh giá #% mới tính là xong. #%, #%, #% chưa tính. Mục tiêu của nhóm là #%. Ví dụ có # việc thì cần # việc xong. "Cần hoàn thành thêm N việc" là số việc còn phải đạt #% để chạm mục tiêu, nếu bạn không thêm việc mới. Thêm việc mới sẽ làm mục tiêu tăng lên. Mỗi việc ngày có các vòng tròn: một vòng là một khối thời gian bạn đã dùng. Vòng tròn chỉ để theo dõi thời gian, không ảnh hưởng điểm.': 'The Work group score = the number of daily items rated exactly #% divided by the number of planned daily items. Only a #% rating counts as done; #%, #%, #% do not count. The group target is #%. For example, with # items you need # done. "# more to complete" is how many items still need to reach #% to hit the target, if you add no new items. Adding new items raises the target. Each daily item has circles: one circle is one time block you used. Circles only track time and do not affect the score.',
  // ----- Tuần -----
  'Chưa có nhiệm vụ tuần.': 'No weekly tasks yet.', 'Nhiệm vụ tuần': 'Weekly tasks', '+ Thêm nhiệm vụ tuần': '+ Add weekly task', 'Thêm nhiệm vụ tuần': 'Add weekly task', 'Sửa nhiệm vụ tuần': 'Edit weekly task', 'Tên nhiệm vụ tuần': 'Weekly task name', '(nhiệm vụ tuần mới)': '(new weekly task)', 'Đã lưu nhiệm vụ tuần': 'Weekly task saved', 'Nhiệm vụ tuần được tạo ở tab Tuần (có nút gợi ý từ nhiệm vụ này).': 'Weekly tasks are created in the Week tab (there is a suggest button for this task).', 'Việc ngày được thêm ở tab Hôm nay.': 'Daily items are added in the Today tab.',
  'Sử dụng thời gian': 'Time usage', 'đã tô / # giờ kế hoạch': 'marked / # planned hours', '# giờ': '# hours', 'Review tuần': 'Weekly review', 'Điều làm tốt': 'What went well', 'Điều cản trở': 'What got in the way', 'Chỉnh gì cho tuần sau': 'What to adjust next week',
  '· chạm một ngày để xem': '· tap a day to view it', '· nền xanh lá: đạt cả hai, nền hồng: có nhóm không đạt': '· green: both passed, pink: a group missed', 'Từ tuần trước còn thiếu:': 'Still missing from last week:', 'Muốn bù thì tích thêm ngày làm cho nhiệm vụ tuần này.': 'To make it up, tick more working days for this weekly task.',
  'Tạo chu kỳ ở tab # tuần trước.': 'Create a cycle in the # weeks tab first.', 'Chưa có chu kỳ.': 'No cycle yet.',
  'Kế thừa từ nhiệm vụ # tuần': 'Inherit from # week task', 'Kế thừa từ nhiệm vụ # tuần:': 'Inherit from # week task:', 'Kế thừa từ nhiệm vụ tuần': 'Inherit from weekly task', 'Cấp trên:': 'Parent:', 'Lấy thông tin từ cấp trên': 'Take details from parent',
  'Chỉ liên kết với cấp trên. Ngày và giờ bạn tự nhập, hoặc bấm nút để lấy giờ từ cấp trên.': 'Only linked to the parent. Enter the date and time yourself, or tap the button to take the time from the parent.', 'Chỉ liên kết với cấp trên. Thông tin bên dưới bạn tự nhập, hoặc bấm nút để lấy từ cấp trên.': 'Only linked to the parent. Fill in the details below yourself, or tap the button to take them from the parent.',
  'Mô tả chi tiết': 'Detailed description', 'Cần làm gì, làm đến mức nào': 'What to do and to what extent', 'Các bước nhỏ': 'Small steps', 'Các bước nhỏ (mỗi dòng một bước)': 'Small steps (one per line)', 'Các ngày làm trong tuần': 'Working days of the week', 'Các ngày làm trong tuần này': 'Working days this week', 'Các ngày trong tuần': 'Days of the week', 'Ngày nào được tích thì ngày đó có việc.': 'Every ticked day gets the item.', 'Việc công ty chỉ xếp Thứ # đến Thứ #. Ngày nào được tích thì ngày đó có việc.': 'Work items can only be scheduled Monday to Friday. Every ticked day gets the item.',
  'Việc công ty chỉ xếp vào Thứ # đến Thứ #.': 'Work items can only be scheduled Monday to Friday.', 'Sửa giờ / ngày': 'Edit time / date', 'Sửa việc ngày': 'Edit daily item', 'Giờ kết thúc phải sau giờ bắt đầu': 'End time must be after start time',
  // ----- gợi ý / checklist -----
  'Danh sách này lấy từ cấp trên. Tích những mục bạn muốn tạo, bỏ tích mục không cần. Việc trùng giờ vẫn tạo được, sẽ có nhãn đỏ để bạn dời giờ sau.': 'This list comes from the parent level. Tick the items you want to create and untick the ones you do not need. Overlapping items can still be created and are marked red so you can move them later.',
  'Bỏ tích tất cả': 'Untick all', 'Tạo # mục đã tích': 'Create # ticked items', 'Tạo tất cả': 'Create all', 'Tạo các mục đã tích': 'Create ticked items', 'Chưa tích mục nào.': 'Nothing ticked.', 'Đã tạo # nhiệm vụ tuần và # việc ngày': 'Created # weekly tasks and # daily items', 'Đã tạo # nhiệm vụ tuần và # việc ngày. # việc trùng giờ, xem nhãn đỏ.': 'Created # weekly tasks and # daily items. # overlap in time, see the red labels.', 'Việc khác': 'Other item',
  // ----- 12 tuần -----
  'Chưa có chu kỳ # tuần ': 'No # week cycle yet ', 'Bắt đầu chu kỳ # tuần': 'Start a # week cycle', 'Tạo chu kỳ đầu tiên': 'Create the first cycle', 'Tạo chu kỳ': 'Create cycle', 'Tạo chu kỳ mới': 'Create new cycle', 'Chu kỳ mới': 'New cycle', 'Chu kỳ #': 'Cycle #', 'Tên chu kỳ': 'Cycle name', 'Tầm nhìn của chu kỳ': 'Cycle vision', 'Vì sao bạn làm chu kỳ này?': 'Why are you doing this cycle?', 'vd Chu kỳ # (Q# #)': 'e.g. Cycle # (Q# #)', 'Bắt đầu (phải là Thứ Hai)': 'Start (must be a Monday)', 'Ngày bắt đầu phải là Thứ Hai.': 'The start date must be a Monday.', 'Gồm # tuần, tổng kết ở cuối tuần #.': 'Lasts # weeks, with a review at the end of week #.',
  'Một chu kỳ gồm # tuần, tổng kết ở cuối tuần #. Sau đó bạn chuyển sang chu kỳ kế tiếp.': 'A cycle lasts # weeks, with a review at the end of week #. After that you move on to the next cycle.', 'Chưa có chu kỳ # tuần': 'No # week cycle yet',
  'Chu kỳ mới để trống. Mục tiêu chưa hoàn thành của chu kỳ trước chỉ là gợi ý, bạn chọn cái nào đưa sang.': 'The new cycle starts empty. Unfinished goals from the previous cycle are only suggestions; you choose which to carry over.', 'Mục tiêu chưa hoàn thành của chu kỳ trước (chọn để đưa sang)': 'Unfinished goals from the previous cycle (pick to carry over)',
  'Kết thúc chu kỳ': 'End cycle', 'Kết thúc chu kỳ này': 'End this cycle', 'Khi tổng kết xong ở cuối tuần #, bấm kết thúc để chuyển sang chu kỳ mới. Chu kỳ cũ chuyển sang chế độ chỉ xem và vẫn nằm trong tab Cuộc sống.': 'When the review at the end of week # is done, tap End to move to a new cycle. The old cycle becomes view-only and stays in the Life tab.', 'Đã kết thúc chu kỳ': 'Cycle ended', 'Chu kỳ đã kết thúc, chỉ xem.': 'This cycle has ended and is view-only.',
  'Kết thúc "Chu kỳ #"? Dữ liệu vẫn giữ nguyên nhưng chỉ xem, không sửa được nữa.': 'End "Cycle #"? The data stays but becomes view-only and can no longer be edited.',
  '#/# – #/# · Chu kỳ #': '#/# – #/# · Cycle #', 'Sửa chu kỳ': 'Edit cycle', 'Cần kết thúc chu kỳ hiện tại trước.': 'End the current cycle first.', 'Chưa có nhiệm vụ # tuần nào.': 'No # week tasks yet.', 'Chưa có mục tiêu.': 'No goals yet.', 'Chưa có chu kỳ nào.': 'No cycles yet.', 'Hãy tạo mục tiêu trước.': 'Create a goal first.',
  'Mục tiêu và nhiệm vụ': 'Goals and tasks', 'Mục tiêu': 'Goal', 'Mục tiêu # tuần': '# week goal', 'Nhiệm vụ # tuần': '# week task', '+ Mục tiêu': '+ Goal', '+ Nhiệm vụ # tuần': '+ # week task', 'Thêm mục tiêu': 'Add goal', 'Thêm nhiệm vụ # tuần': 'Add # week task', 'Sửa mục tiêu': 'Edit goal', 'Sửa nhiệm vụ # tuần': 'Edit # week task', 'Đã lưu mục tiêu': 'Goal saved', 'Đã lưu nhiệm vụ': 'Task saved',
  'Mục tiêu # tuần ': '# week goal ', 'Tên nhiệm vụ': 'Task name', 'Loại nhiệm vụ': 'Task type', 'Thói quen hằng ngày': 'Daily habit', 'Theo tuần': 'Weekly', 'hằng ngày': 'daily', 'Từ tuần': 'From week', 'Đến tuần': 'To week', 'Áp dụng cho các tuần': 'Apply to weeks', 'Chỉ số đo (nếu có)': 'Metric (optional)', 'vd kg, trang sách, % hoàn thành': 'e.g. kg, pages, % complete', 'Vì sao quan trọng': 'Why it matters', 'Thuộc lĩnh vực cuộc sống': 'Life area', 'Lĩnh vực cuộc sống': 'Life area', '(không chọn)': '(none)', 'vd Hoàn thành dự án A': 'e.g. Complete project A', 'vd Viết đặc tả / Ngồi thiền': 'e.g. Write spec / Meditate', 'vd Thu thập yêu cầu Vẽ luồng xử lý': 'e.g. Gather requirements Draw the flow',
  'Cả hai đều được xếp vào mọi ngày bạn tích bên dưới. Thói quen dành cho việc lặp đều (ví dụ ngồi thiền), Theo tuần dành cho việc theo đợt.': 'Both are scheduled on every day you tick below. Habit is for regularly repeated things (such as meditation); Weekly is for work done in bursts.',
  // ----- Cuộc sống -----
  'Tầm nhìn cuộc sống': 'Life vision', 'Bạn muốn cuộc sống của mình ra sao? Vì sao?': 'What do you want your life to look like? Why?', 'Các lĩnh vực': 'Life areas', 'Thêm lĩnh vực': 'Add area', '+ Thêm lĩnh vực': '+ Add area', 'Sửa lĩnh vực': 'Edit area', 'Chia cuộc sống thành vài lĩnh vực (Sức khỏe, Gia đình, Nghề nghiệp, Tài chính…). Mỗi mục tiêu # tuần sẽ gắn với một lĩnh vực.': 'Divide your life into a few areas (Health, Family, Career, Finance…). Each # week goal is attached to one area.', 'vd Sức khỏe, Gia đình, Nghề nghiệp, Tài chính': 'e.g. Health, Family, Career, Finance', 'Mục tiêu dài hạn của lĩnh vực này': 'Long-term goal for this area', 'Bạn muốn ra sao sau # đến # năm?': 'Where do you want to be in # to # years?', 'Chưa có mục tiêu dài hạn': 'No long-term goal yet', 'Nhập tên lĩnh vực.': 'Enter an area name.', 'Các chu kỳ # tuần': 'The # week cycles',
  // ----- Nhật ký -----
  'Hôm nay của bạn thế nào?': 'How was your day?', 'Hôm đó của bạn thế nào?': 'How was that day?', 'Tiêu đề (không bắt buộc)': 'Title (optional)', 'Tìm trong nhật ký (gõ không dấu cũng được)': 'Search the diary (typing without accents works too)', 'Các bài đã viết': 'Entries written', 'Đã viết # bài': '# entries written', 'Đã viết # bài · # ngày liên tục': '# entries written · # days in a row', 'Đã viết # bài · # ngày liên tục · # bài khớp': '# entries written · # days in a row · # matches', 'Tháng #/# · # bài': 'Month #/# · # entries', 'Thùng rác · # bài': 'Trash · # entries', 'Chưa có bài nào. Viết bài đầu tiên ở khung phía trên, app tự lưu khi bạn gõ.': 'No entries yet. Write the first one in the box above; the app saves as you type.',
  'Chuyển vào thùng rác': 'Move to trash', 'Xóa bài này': 'Delete this entry', 'Xóa hẳn': 'Delete permanently', 'Đang trống: chưa xóa bài đã lưu': 'Empty: the saved entry is not deleted yet',
  'Bài nhật ký ngày #/#/# đang để trống. Chuyển bài vào thùng rác (giữ # ngày, khôi phục được)? Nếu không, app giữ nội dung đã lưu.': 'The diary entry for #/#/# is empty. Move it to the trash (kept # days, can be restored)? If not, the app keeps the saved content.', 'Chuyển bài nhật ký ngày #/#/# vào thùng rác? Bài được giữ # ngày, bạn khôi phục được trong mục Thùng rác bên dưới.': 'Move the diary entry for #/#/# to the trash? It is kept for # days and can be restored from the Trash section below.',
  'Bài đã xóa được giữ # ngày rồi tự xóa hẳn. Thùng rác chỉ nằm trong máy và trong bản sao lưu, không đưa lên Sheet.': 'Deleted entries are kept for # days, then removed for good. The trash lives only on this device and in backups; it is not sent to the Sheet.', 'Xóa hẳn bài ngày #/#/#? Bài sẽ mất vĩnh viễn, không khôi phục được.': 'Permanently delete the entry for #/#/#? It will be lost for good and cannot be restored.', 'Đã khôi phục bài ngày #/#/#': 'Restored the entry for #/#/#',
  // ----- khối thời gian & sơ đồ -----
  'Khối thời gian': 'Time blocks', 'Khối thời gian (màu riêng)': 'Time blocks (own colors)', 'Thêm khối thời gian': 'Add time block', 'Sửa khối thời gian': 'Edit time block', '+ Thêm khối': '+ Add block', 'Sao chép từ tuần trước': 'Copy from last week', 'Tên khối': 'Block name', 'Xóa khối': 'Delete block', 'Đã lưu khối': 'Block saved', 'Đã xóa khối': 'Block deleted', 'Đã thêm # khối': 'Added # blocks', 'Ghi chú (không bắt buộc)': 'Note (optional)', 'vd Strategic': 'e.g. Strategic', 'Nhập tên khối thời gian.': 'Enter a time block name.',
  'Khối liền mạch cho việc quan trọng nhất của kế hoạch': 'An uninterrupted block for the most important work in the plan', 'Khối cho email, tin nhắn, việc vặt phát sinh': 'A block for email, messages and small tasks that come up', 'Thời gian cá nhân, nghỉ ngơi, nạp lại năng lượng': 'Personal time, rest and recharging',
  'Bấm một gợi ý để lấy tên, hoặc tự đặt tên khác. Strategic: khối liền mạch cho việc quan trọng nhất của kế hoạch; Buffer: khối cho email, tin nhắn, việc vặt phát sinh; Breakout: thời gian cá nhân, nghỉ ngơi, nạp lại năng lượng.': 'Tap a suggestion to use its name, or choose your own. Strategic: an uninterrupted block for the most important work in the plan; Buffer: a block for email, messages and small tasks that come up; Breakout: personal time, rest and recharging.',
  'Tuần này chưa có khối nào. Khối là khoảng giờ bạn tự giữ cho một mục đích, ví dụ Strategic, Buffer, Breakout.': 'No blocks this week yet. A block is a stretch of time you reserve for one purpose, for example Strategic, Buffer, Breakout.',
  'Từ tuần … đến tuần …. Mỗi tuần là một khối riêng, sau này sửa giờ riêng từng tuần được.': 'From week … to week …. Each week gets its own block, so you can change the time for a single week later.', 'Chỉ sửa khối của tuần #. Các tuần khác giữ nguyên.': 'Only the block of week # is edited. Other weeks stay the same.', 'Xóa khối "Strategic" của tuần #? Các tuần khác không bị ảnh hưởng.': 'Delete the "Strategic" block of week #? Other weeks are not affected.',
  'Không có khối mới để sao chép (tuần trước chưa có khối, hoặc đã có đủ).': 'No new blocks to copy (last week has none, or they already exist).',
  'Sơ đồ ngày': 'Day timeline', 'Sơ đồ tuần': 'Week timeline', 'Sơ đồ # tuần': '# week timeline', 'Ngày này chưa có việc hay khối thời gian nào.': 'This day has no items or time blocks yet.', 'Tuần này chưa có nhiệm vụ hay khối thời gian nào.': 'This week has no tasks or time blocks yet.', 'Chưa có nhiệm vụ # tuần nào.': 'No # week tasks yet.',
  'Giờ làm việc công ty': 'Work hours', 'Viền đỏ: trùng giờ': 'Red outline: overlapping time', 'Số trong mỗi ô là giờ bắt đầu. Ô đậm = đã đánh giá #%, ô nhạt = chưa xong.': 'The number in each cell is the start time. A solid cell = rated #%, a pale cell = not done yet.', 'Mỗi ô là một tuần. Ô càng đậm thì tuần đó càng nhiều việc đã xong; ô rất nhạt là tuần chưa có việc ngày. Chạm một ô để mở tuần đó.': 'Each cell is one week. The darker the cell, the more items are done that week; a very pale cell means no daily items yet. Tap a cell to open that week.', 'Việc': 'Item',
  // ----- chi tiết / xóa -----
  'Xóa mục này?': 'Delete this item?', 'Xóa việc này': 'Delete this item', 'Mục này không còn tồn tại.': 'This item no longer exists.', 'Xóa mục này sẽ xóa luôn các mục cấp dưới:': 'Deleting this item also deletes the items below it:', 'Chưa có.': 'None yet.', 'Chỉ số': 'Metric', 'Lĩnh vực': 'Area', 'Đánh dấu đã hoàn thành': 'Mark as completed', 'Bỏ đánh dấu hoàn thành': 'Unmark as completed', 'Đã đánh dấu hoàn thành': 'Marked as completed', 'Đã bỏ đánh dấu': 'Unmarked', 'Đã đánh giá: hoàn thành': 'Rated: completed', 'Chỉ #% mới tính là hoàn thành.': 'Only #% counts as completed.', 'mới xong nửa': 'only half done',
  'Cầu lông': 'Badminton',
  // ----- đồng bộ / sao lưu -----
  'Đồng bộ': 'Sync', 'Đã đồng bộ: nhận # thay đổi từ Sheet.': 'Synced: received # changes from the Sheet.', 'Hoàn tác': 'Undo', 'Đã hoàn tác': 'Undone', 'Đã nhập dữ liệu': 'Data imported', 'Cần có mạng': 'Internet needed',
  'Đang có một lần đồng bộ khác chạy. Đợi khoảng # phút rồi bấm lại, hoặc đóng hẳn app và mở lại.': 'Another sync is running. Wait about # minutes and tap again, or close the app completely and reopen it.', 'Đã tạo file quan-ly-ke-hoach-#-#-#.json': 'Created file quan-ly-ke-hoach-#-#-#.json',
  'Chưa kết nối Google Sheet.': 'Not connected to Google Sheet.', 'Lỗi đồng bộ': 'Sync error',
  // ----- ngày trong tuần -----
  'Thứ Hai': 'Monday', 'Thứ Ba': 'Tuesday', 'Thứ Tư': 'Wednesday', 'Thứ Năm': 'Thursday', 'Thứ Sáu': 'Friday', 'Thứ Bảy': 'Saturday', 'Chủ nhật': 'Sunday', 'CN': 'Sun',
  'Ngày hôm nay': 'Today',
  '# từ': '# words', '# từ · còn # ngày': '# words · # days left', 'Việc ngày': 'Daily items', 'Khối #': 'Block #', 'Số khối kế hoạch': 'Planned blocks', 'Quản lý ·': 'Manager ·', '· Tuần #/#': '· Week #/#', 'Sức khỏe': 'Health', 'Gia đình': 'Family', 'Nghề nghiệp': 'Career', 'Tài chính': 'Finance',
  'Tuần # đến # · T# T# T# T# T# · #:#–#:# · # ngày/tuần': 'Weeks # to # · Mon Tue Wed Thu Fri · #:#–#:# · # days/week'
};

// ----- thông báo lỗi và nhắn từ store / giao diện -----
Object.assign(EN, {
  'Chu kỳ này đã kết thúc, chỉ xem.': 'This cycle has ended and is view-only.', 'Cần kết thúc chu kỳ hiện tại trước khi tạo chu kỳ mới.': 'End the current cycle before creating a new one.', 'Đang có một chu kỳ khác chưa kết thúc.': 'Another cycle has not ended yet.', 'Không tìm thấy chu kỳ.': 'Cycle not found.', 'Chu kỳ mới phải bắt đầu sau khi chu kỳ trước kết thúc (hết tuần #).': 'The new cycle must start after the previous cycle ends (after week #).',
  'Chọn loại nhiệm vụ.': 'Choose a task type.', 'Chọn mục tiêu # tuần cho nhiệm vụ này.': 'Choose a # week goal for this task.', 'Chọn nhiệm vụ # tuần cho nhiệm vụ tuần này.': 'Choose a # week task for this weekly task.', 'Chọn nhiệm vụ tuần cho việc ngày này.': 'Choose a weekly task for this daily item.', 'Chọn nhóm Công ty hoặc Cá nhân.': 'Choose the Work or Personal group.', 'Chọn ít nhất một ngày trong tuần.': 'Choose at least one day of the week.',
  'File không phải bản sao lưu của app Quản lý.': 'This file is not a backup of the Manager app.', 'File không đọc được (không phải JSON).': 'The file cannot be read (not JSON).', 'Giờ bắt đầu và kết thúc của khối không hợp lệ.': 'The block\'s start and end times are invalid.', 'Giờ kết thúc phải sau giờ bắt đầu.': 'The end time must be after the start time.', 'Giờ rảnh buổi tối không hợp lệ.': 'The evening free time is invalid.',
  'Khoảng tuần không hợp lệ (từ 1 đến 12).': 'Invalid week range (from 1 to 12).', 'Không tìm thấy bài nhật ký.': 'Diary entry not found.', 'Không tìm thấy bài trong thùng rác.': 'Entry not found in the trash.', 'Không tìm thấy ghi chú.': 'Note not found.', 'Không tìm thấy khối thời gian.': 'Time block not found.', 'Không tìm thấy mục tiêu.': 'Goal not found.', 'Không tìm thấy nhiệm vụ tuần.': 'Weekly task not found.', 'Không tìm thấy nhiệm vụ.': 'Task not found.', 'Không tìm thấy review.': 'Review not found.', 'Không tìm thấy việc ngày.': 'Daily item not found.',
  'Loại dữ liệu không đúng.': 'Wrong data type.', 'Lĩnh vực không tồn tại.': 'Area does not exist.', 'Mục tiêu đã có nhiệm vụ nên không đổi nhóm được.': 'This goal already has tasks, so its group cannot be changed.', 'Ngày không hợp lệ.': 'Invalid date.', 'Nhập tên mục tiêu.': 'Enter a goal name.', 'Nhập tên nhiệm vụ tuần.': 'Enter a weekly task name.', 'Nhập tên nhiệm vụ.': 'Enter a task name.', 'Tuần không hợp lệ.': 'Invalid week.', 'Vòng tròn không tồn tại.': 'Circle does not exist.', 'Đã có việc ngày nên không đổi được ngày bắt đầu.': 'Daily items already exist, so the start date cannot be changed.',
  'Tuần 1 không có tuần trước để sao chép.': 'Week 1 has no previous week to copy from.', 'Việc công ty chỉ xếp vào Thứ 2 đến Thứ 6.': 'Work items can only be scheduled Monday to Friday.', 'Chọn nhóm công ty hoặc cá nhân.': 'Choose the Work or Personal group.', 'Nhập tên khối thời gian': 'Enter a time block name',
  'Chưa tích mục nào': 'Nothing ticked', 'Không lưu được.': 'Could not save.', 'Không lưu được nhật ký.': 'Could not save the diary.', 'Không xóa được.': 'Could not delete.', 'Không khôi phục được.': 'Could not restore.',
  'Không mở được cơ sở dữ liệu trong máy. Dữ liệu chỉ lưu tạm trong phiên này, hãy xuất file sao lưu.': 'Cannot open the database on this device. Data is only kept temporarily in this session; export a backup file.', 'Bạn chưa sao lưu lần nào.': 'You have never backed up.', 'Chủ nhật: sao lưu cuối tuần.': 'Sunday: weekly backup.',
  'Việc cần làm': 'To do', 'Đang đạt': 'On track', 'Đang tụt': 'Behind'
});

// ----- thay từng phần: dùng khi không có nguyên câu (câu ghép có tên người dùng tự đặt, câu hiếm gặp) -----
const WD = { 2: 'Mon', 3: 'Tue', 4: 'Wed', 5: 'Thu', 6: 'Fri', 7: 'Sat' };
export const FRAG = [
  [/^Tuần (\d+) đến (\d+)/, 'Weeks $1 to $2'], [/\bT(\d+)–(\d+)\b/g, 'W$1–$2'], [/hằng ngày/g, 'daily'], [/^Cả tuần: /, 'This week: '], [/hiện ở tuần/g, 'now in week'], [/Việc ngày thuộc một nhiệm vụ tuần\./g, 'A daily item belongs to a weekly task.'], [/Giờ kết thúc phải sau giờ bắt đầu/g, 'End time must be after start time'],
  [/Công ty/g, 'Work'], [/Cá nhân/g, 'Personal'], [/\(mục tiêu (\d+)%\)/g, '(target $1%)'], [/mục tiêu/g, 'target'],
  [/^Tuần (\d+): /, 'Week $1: '], [/^Công ty: /, 'Work: '], [/^Cá nhân: /, 'Personal: '],
  [/^Trùng giờ với: ?/, 'Overlaps with: '], [/^Trùng giờ với /, 'Overlaps with '], [/^Kết thúc "(.*)"\?/, 'End "$1"?'],
  [/^Xóa khối "(.*)" của tuần (\d+)\? Các tuần khác không bị ảnh hưởng\./, 'Delete the "$1" block of week $2? Other weeks are not affected.'],
  [/^Xóa lĩnh vực "(.*)"\? Các mục tiêu gắn với lĩnh vực này vẫn giữ, chỉ bỏ liên kết\./, 'Delete the area "$1"? Goals attached to it are kept; only the link is removed.'],
  [/^Xóa mục này\? /, 'Delete this item? '], [/Không có bài nào khớp "(.*)"\./, 'No entries match "$1".'],
  [/^Đã tạo Chu kỳ (.*)/, 'Created Cycle $1'], [/^Đã tạo quỹ "(.*)"/, 'Created fund "$1"'], [/^Đã lưu vào (.*)/, 'Saved to $1'], [/^Đã sao chép (\d+) khối từ tuần (\d+)/, 'Copied $1 blocks from week $2'],
  [/^Ngày này nằm ngoài chu kỳ "(.*)"\. Bạn vẫn ghi chú được, nhưng chưa thêm việc\./, 'This date is outside the cycle "$1". You can still take notes, but cannot add items yet.'],
  [/^Chưa có nhiệm vụ tuần cho nhóm (.*)\. Tạo ở tab Tuần\./, 'No weekly tasks for the $1 group yet. Create them in the Week tab.'],
  [/^Không còn nhiệm vụ 12 tuần nào cần thêm cho tuần (\d+)\./, 'No more 12 week tasks need adding for week $1.'],
  [/^Không có gì để gợi ý cho tuần (\d+)\. Mọi ngày đã chọn đều đã có việc\./, 'Nothing to suggest for week $1. Every selected day already has items.'],
  [/^Xem thêm \((\d+) bài nữa\)/, 'Show more ($1 more entries)'], [/^↶ Hoàn tác lần nhận từ Sheet$/, 'Undo last receive from Sheet'], [/^Đưa dữ liệu trong máy về trạng thái trước lần nhận từ Sheet lúc (.*)\? Các dòng trên Sheet không bị xóa: nếu chúng vẫn còn trên Sheet, lần đồng bộ sau sẽ nhận lại\. Muốn bỏ hẳn thì sửa hoặc đánh Xóa trên Sheet\.$/, 'Return the data on this device to its state before the receive from Sheet at $1? Rows on the Sheet are not deleted: if they are still on the Sheet, the next sync will receive them again. To remove them for good, edit or mark Delete on the Sheet.'],
  [/\(thiếu (\d+) ngày\)/g, '(missing $1 days)'], [/^… và (\d+) mục tiêu khác/, '… and $1 more goals'],
  [/^Đã thêm (\d+) khối/, 'Added $1 blocks'],
  [/(\d+) ngày\/tuần/g, '$1 days/week'], [/ngày\/tuần/g, 'days/week'], [/làm (\d+) ngày trong tuần/g, 'works $1 days a week'], [/ngày trong tuần/g, 'days a week'],
  [/\bT([2-7])\b/g, (m, d) => WD[d]], [/\bCN\b/g, 'Sun'],
  [/Thứ Hai/g, 'Monday'], [/Thứ Ba/g, 'Tuesday'], [/Thứ Tư/g, 'Wednesday'], [/Thứ Năm/g, 'Thursday'], [/Thứ Sáu/g, 'Friday'], [/Thứ Bảy/g, 'Saturday'], [/Chủ nhật/g, 'Sunday'],
  [/\(tuần (\d+)\)/g, '(week $1)'], [/\(tối đa (\d+)/g, '(max $1'], [/ · ngưỡng (\d+)%/g, ' · threshold $1%'],
  [/(\d+) việc xong/g, '$1 items done'], [/ việc ngày xong/g, ' daily items done'], [/ ngày xong/g, ' days done'], [/ bước /g, ' step '], [/ ngày liên tục/g, ' days in a row'], [/(\d+) bài/g, '$1 entries'], [/ khối (\d+) phút/g, ' blocks of $1 min'], [/^(\d+) khối (\d+) phút/, '$1 blocks of $2 min'],
  [/(\d+) giờ kế hoạch/g, '$1 planned hours'], [/(\d+) giờ/g, '$1 hours'], [/(\d+) tuần/g, '$1 weeks'], [/(\d+) ngày/g, '$1 days'], [/(\d+) phút/g, '$1 min']
];

// ----- Chi tiêu: thông báo và nhãn dựng bằng mã -----
Object.assign(EN, {
  'Chưa có dữ liệu.': 'No data yet.', 'Chưa có khoản chi.': 'No spending yet.', 'Kỳ này chưa có khoản chi nào.': 'No spending this period yet.', 'Chưa tìm thấy số chia lọ của kỳ này trong sheet Lương.': 'The jar split for this period was not found in the Lương sheet.',
  'Chưa kết nối. Bấm ⚙ để dán mã.': 'Not connected. Tap ⚙ to paste the code.', 'Chắc chắn?': 'Are you sure?', 'Chọn hoặc tạo quỹ trước': 'Choose or create a fund first', 'Chọn mục': 'Choose a category', 'Chọn ngày Thứ 2 đầu tiên': 'Choose the first Monday', 'Chọn ngày': 'Choose a date', 'Chọn tháng ở phía trên': 'Choose a month above', 'Chọn tháng': 'Choose a month',
  'Cần có mạng để tạo quỹ': 'Internet needed to create a fund', 'Cần có mạng để đặt số dư': 'Internet needed to set balances', 'Hãy kết nối trước (⚙)': 'Connect first (⚙)', 'Khóa không đúng.': 'Invalid key.', 'Khóa không đúng. Lấy lại mã từ menu Chi tiêu.': 'Invalid key. Get the code again from the Spending menu.',
  'Không có mạng, bạn vẫn có thể tự chọn ngày.': 'No internet, but you can still choose the date yourself.', 'Không có mạng, đang hiện bản đã tải trước.': 'No internet, showing the previously loaded version.', 'Không có mạng. Mã đã lưu, thử lại khi có mạng.': 'No internet. The code is saved; try again when online.',
  'Máy chủ trả về dữ liệu lạ.': 'The server returned unexpected data.', 'Máy chủ trả về dữ liệu lạ. Kiểm tra web app đã đặt "Bất kỳ ai" chưa. Khoản này vẫn được giữ.': 'The server returned unexpected data. Check that the web app is set to "Anyone". This item is still kept.', 'Máy chủ trả về dữ liệu lạ. Kiểm tra web app đã đặt "Bất kỳ ai" và đã triển khai phiên bản mới.': 'The server returned unexpected data. Check that the web app is set to "Anyone" and the new version is deployed.',
  'Mã kết nối không đúng hoặc đã bị đổi. Vào ⚙ để dán mã mới. Khoản này vẫn được giữ.': 'The connection code is wrong or has changed. Open ⚙ to paste a new code. This item is still kept.', 'Ngày này không phải thứ Hai': 'This date is not a Monday', 'Ngày đó không phải thứ Hai': 'That date is not a Monday',
  'Nhập loại (vd Lương #, Thưởng)': 'Enter a type (e.g. Salary #, Bonus)', 'Nhập số dư ít nhất một tài khoản': 'Enter a balance for at least one account', 'Nhập số tiền': 'Enter an amount', 'Nhập tên quỹ': 'Enter a fund name', 'Nhập ít nhất một lọ': 'Enter at least one jar',
  'Đã lưu số dư': 'Balances saved', 'Đã lưu trong máy, sẽ tự gửi khi có mạng.': 'Saved on this device; it will be sent automatically when online.', 'Đã lưu trong máy. Hãy kết nối để gửi lên Google Sheets.': 'Saved on this device. Connect to send it to Google Sheets.', 'Đã lưu trong máy. Đang gửi...': 'Saved on this device. Sending...',
  'Chưa tải được.': 'Could not load.', 'Chưa tải được (cần cập nhật Apps Script bản mới).': 'Could not load (the Apps Script needs to be updated).', 'Không tạo được': 'Could not create', 'Không lưu được': 'Could not save', 'Lỗi': 'Error', 'Lỗi không rõ': 'Unknown error', 'lỗi không rõ': 'unknown error', 'không rõ': 'unknown',
  'Tổng chi': 'Total spent', 'Tổng': 'Total', 'Chi trung bình / ngày': 'Average spending / day', 'Chi lũy kế': 'Cumulative spending', 'Thu lũy kế': 'Cumulative income', 'Thu nhập': 'Income', 'Thống kê': 'Statistics', 'Số dư': 'Balance', 'Số dư lọ DH': 'DH jar balance', 'Phân bổ': 'Allocated', 'Đã chi': 'Spent', 'Kỳ': 'Period', 'Kỳ này': 'This period', 'Kỳ trước': 'Last period', 'Tiết kiệm (DH)': 'Savings (DH)', 'Tiết kiệm (vào lọ DH)': 'Savings (into DH jar)', 'Chia lọ': 'Jar split', 'Chuyển': 'Transfer', 'Chuyển khoản': 'Transfer', 'Nhập': 'Enter', 'Quỹ': 'Funds', 'Tài khoản': 'Accounts', 'Đầu tháng': 'Start of month', 'Cập nhật': 'Updated', 'Tải lại ': 'Reload ',
  'Thử lại ': 'Retry ', 'Đã gửi': 'Sent', 'Đã hủy': 'Cancelled', 'Đã đổ': 'Poured', 'Chờ': 'Pending', 'Có': 'Yes', 'Lưu chuyển khoản': 'Save transfer', 'Cộng vào tài khoản': 'Add to account', 'chưa đặt số dư': 'balance not set', 'đã hết hoặc âm': 'used up or negative', 'đ': 'đ',
  '(cho ai / ai trả)': '(for whom / who paid)', '(khoản gì)': '(what for)', '(tên khoản: Nhà, Mạng, xăng...)': '(item name: Rent, Internet, fuel...)', '(tự chọn theo mục)': '(auto-chosen by category)',
  'Giặt quần áo': 'Laundry', 'Quần áo': 'Clothes', 'Điện thoại': 'Phone', 'Điện quê': 'Home electricity', 'Mạng': 'Internet', 'Mẹ': 'Mother', 'Bố mẹ': 'Parents', 'xăng': 'fuel', 'Ăn sáng': 'Breakfast', 'Ăn trưa': 'Lunch', 'Ăn tối': 'Dinner'
});
const PH = [
  ['Thanh cam = mục đã chi nhiều hơn cả kỳ trước. "Kỳ trước" tính cả sheet, kỳ này có thể chưa hết.', 'Orange bar = spent more than all of last period. "Last period" counts the whole sheet; this period may not be over yet.'],
  ['Đơn vị: nghìn đồng ("tr" = triệu). Chi tiết lấy từ các ô của sheet tuần; thu và lọ lấy từ sheet Lương. Kỳ cũ chưa hiện thì dùng menu Chi tiêu → Gắn ngày cho sheet cũ trong Google Sheet.', 'Unit: thousand VND ("tr" = million). Details come from the cells of the week sheets; income and jars come from the Lương sheet. If an old period is missing, use the Spending menu → Assign dates to old sheets in Google Sheets.'],
  ['✓ đã vào bảng, ⏳ đang chờ, ⚠ lỗi, ↩ đã hủy. Hủy = trừ ngược đúng ô đã ghi (muốn sửa: hủy rồi nhập lại).', '✓ in the table, ⏳ waiting, ⚠ error, ↩ cancelled. Cancel = reverses exactly the cell that was written (to fix an item: cancel it, then enter it again).'],
  ['Đã ghi vào Nhật ký, chưa vào bảng: ', 'Written to the Log, not yet in the table: '],
  ['khoản của quỹ này đang chờ gửi, chưa tính vào số dư.', 'items of this fund are waiting to be sent and are not counted in the balance yet.'], ['khoản chờ gửi chưa tính vào số dư.', 'pending items are not counted in the balance yet.'], ['khoản chờ gửi chưa tính.', 'pending items are not counted.'],
  ['Bấm Đặt số dư để nhập số dư thật.', 'Tap Set balances to enter the real balances.'], ['Cập nhật ', 'Updated '], ['Theo ', 'Per '], [', cập nhật ', ', updated '], [', so với ', ', compared with '], [' gốc ', ' base '], [' lúc ', ' at '], ['Sheet gần nhất: ', 'Latest sheet: '], ['Số dư: ', 'Balance: '],
  ['Không hủy được: ', 'Could not cancel: '], ['Không kết nối được: ', 'Could not connect: '], ['Không lấy được gợi ý: ', 'Could not get suggestions: '], ['Lỗi: ', 'Error: '], ['Đã lưu vào ', 'Saved to '], ['Đã tạo quỹ "', 'Created fund "'],
  [' · đã kết thúc', ' · ended'], [' · chưa bắt đầu (còn ', ' · not started (in '], [' · còn ', ' · '], [', còn ', ', '], [' · ngày ', ' · day '], [' · trước ', ' · previous '], [' (trước ', ' (previous '], ['chỉ còn', 'only'], ['→ kết thúc', '→ ends'], ['(# tuần)', '(# weeks)'],
  ['Chi (nghìn đồng) · ', 'Spending (thousand VND) · '], ['Chi tiêu (', 'Spending ('], ['Lọ ', 'Jar '], ['tuần)', 'weeks)'], ['ngày)', 'days)'], [' ngày', ' days'], [' tuần', ' weeks'], ['khoản', 'items'], ['Cần có mạng', 'Internet needed']
];
for (const [vi, en] of PH) FRAG.push([new RegExp(vi.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), en]);

Object.assign(EN, {
  'Chỉ đánh giá #% mới tính là xong. #%, #%, #% chưa tính.': 'Only a #% rating counts as done. #%, #% and #% do not count.',
  'Mục tiêu của nhóm là #%. Ví dụ có # việc thì cần # việc xong.': 'The group target is #%. For example, with # items you need # done.',
  '"Cần hoàn thành thêm N việc" là số việc còn phải đạt #% để chạm mục tiêu, nếu bạn không thêm việc mới. Thêm việc mới sẽ làm mục tiêu tăng lên.': '"More to complete: N" is how many items still need to reach #% to hit the target, if you add no new items. Adding new items raises the target.',
  'Mỗi việc ngày có các vòng tròn: một vòng là một khối thời gian bạn đã dùng. Vòng tròn chỉ để theo dõi thời gian, không ảnh hưởng điểm.': 'Each daily item has circles: one circle is one time block you used. Circles only track time and do not affect the score.',
  'Mặc định': 'Default', 'Kem': 'Cream', 'Xanh nhạt': 'Light blue', 'Hồng nhạt': 'Light pink', 'Xanh lá nhạt': 'Light green', 'Tím nhạt': 'Light purple', 'Xám đậm': 'Dark gray',
  'Tầm nhìn': 'Vision', 'Ngưỡng đạt công ty (%)': 'Work pass threshold (%)', 'Ngưỡng đạt cá nhân (%)': 'Personal pass threshold (%)',
  'Ngôn ngữ': 'Language', 'Màu nền': 'Background color', 'Ảnh nền từ điện thoại': 'Background photo from your phone', 'Chọn ảnh': 'Choose photo', 'Chọn ảnh khác': 'Choose another photo', 'Bỏ ảnh nền': 'Remove background', 'Xóa ảnh khỏi máy': 'Delete photo from device', 'Dùng ảnh đã chọn': 'Use the chosen photo', 'Độ phủ làm mờ ảnh': 'Photo fade', 'Kéo lên để ảnh nhạt hơn, chữ dễ đọc hơn.': 'Drag up to fade the photo so text is easier to read.', 'Đóng': 'Close',
  'Đổi ngôn ngữ sẽ tải lại app. Dữ liệu của bạn không bị ảnh hưởng. Tên mục tiêu, nhiệm vụ và ghi chú bạn tự nhập được giữ nguyên.': 'Changing the language reloads the app. Your data is not affected. Names of goals, tasks and notes you typed stay as they are.',
  'Ảnh nền và ngôn ngữ chỉ lưu trong điện thoại này, không đồng bộ lên Google Sheet.': 'The background and language are stored on this phone only and are not synced to Google Sheet.',
  'Ảnh quá lớn để lưu trong máy. Hãy chọn ảnh khác.': 'The photo is too large to store on this device. Choose another one.', 'Không đọc được ảnh này.': 'This photo cannot be read.'
});
FRAG.unshift([/^Điểm nhóm (.*?) = số việc ngày được đánh giá đúng (\d+)% chia cho số việc ngày đã lên kế hoạch\./, '$1 group score = number of daily items rated exactly $2% divided by the number of planned daily items.']);

Object.assign(EN, {
  '☑ Chọn để xóa': '☑ Select to delete', 'Đã chọn # mục': '# selected', 'Chọn tất cả': 'Select all', 'Xóa đã chọn': 'Delete selected', 'Xong': 'Done', 'Chọn để xóa': 'Select to delete', 'Xóa': 'Delete', 'Đã xóa # mục': 'Deleted # items'
});
FRAG.unshift(
  [/^Xóa (\d+) /, 'Delete $1 '], [/ Sẽ xóa luôn các mục cấp dưới \(tối đa /, ' This also deletes the items below (up to '], [/, trong đó (\d+) việc đã đánh giá\)/, ', of which $1 already rated)'],
  [/sẽ thay TOÀN BỘ dữ liệu hiện tại\. Dòng nào khác với Sheet thì lần đồng bộ sau sẽ lấy theo Sheet\. Tiếp tục\?/, 'will replace ALL current data. Any row that differs from the Sheet will be taken from the Sheet at the next sync. Continue?'], [/^Nhập file sao lưu \(/, 'Import backup file ('],
  [/Không khôi phục được \(trừ khi có bản sao lưu\)\. Tiếp tục\?/, 'This cannot be undone (unless you have a backup). Continue?'],
  [/(\d+) nhiệm vụ 12 tuần/g, '$1 12-week tasks'], [/(\d+) nhiệm vụ tuần/g, '$1 weekly tasks'], [/(\d+) việc ngày/g, '$1 daily items'], [/(\d+) mục tiêu/g, '$1 goals'], [/(\d+) khối thời gian/g, '$1 time blocks'], [/^Đã xóa (\d+) mục\. Có mục không xóa được: /, 'Deleted $1 items. Some could not be deleted: ']
);

// ----- Tên / Mô tả cho việc ngày -----
Object.assign(EN, {
  'Giờ ghi ở bên trái mỗi dòng. Ô đậm = đã đánh giá #%, ô nhạt = chưa xong.': 'The time is shown at the left of each row. A solid cell = rated #%, a pale cell = not done.',
  'Tên việc': 'Task name', 'Không bắt buộc.': 'Optional.', 'Kế thừa từ mục tiêu': 'Inherit from goal',
  'Lấy mô tả và giờ từ cấp trên': 'Take description and time from parent',
  'Việc này cần làm gì (chỉ hiện khi bấm vào việc)': 'What this task involves (shown only when you open it)',
  'Để trống thì dùng tên nhiệm vụ tuần': 'Leave empty to use the weekly task name',
  'Chỉ liên kết với cấp trên. Tên, mô tả, ngày và giờ bạn tự nhập, hoặc bấm nút để lấy mô tả và giờ từ cấp trên.': 'This only links to the parent. Type the name, description, date and time yourself, or tap the button to take the description and time from the parent.'
});
FRAG.unshift([/Để trống thì dùng tên nhiệm vụ tuần: /, 'Leave empty to use the weekly task name: ']);

// ----- Nút biểu tượng và ⓘ -----
Object.assign(EN, {
  'Giải thích': 'Explain', 'Thêm việc': 'Add task', 'Thêm khối': 'Add block', 'Đã chọn': 'Selected',
  '⟲ Khôi phục': '⟲ Restore', '🗑 Xóa': '🗑 Delete', 'Xem thêm # bài nữa': 'Show # more entries'
});
FRAG.unshift([/^Xem thêm (\d+) bài nữa$/, 'Show $1 more entries']);

// ----- mức ưu tiên -----
Object.assign(EN, {
  'Ưu tiên': 'Priority', 'Cao': 'High', 'Vừa': 'Medium', 'Thấp': 'Low',
  'Ưu tiên cao': 'High priority', 'Ưu tiên vừa': 'Medium priority', 'Ưu tiên thấp': 'Low priority',
  'Trùng giờ': 'Overlap'
});
FRAG.unshift([/^· (\d+) khối$/, '· $1 block(s)']);

// ----- nhắc việc (app Android) & phiên bản -----
Object.assign(EN, {
  'Nhắc việc': 'Reminders', 'Nhắc trước giờ bắt đầu việc': 'Remind me before a task starts', 'Nhắc trước': 'Remind me',
  'Gửi thông báo thử': 'Send a test notification', 'Cho phép báo đúng giờ': 'Allow exact-time alerts',
  'Chỉ có trong ứng dụng Android (APK).': 'Only available in the Android app (APK).',
  'Android sẽ báo trước giờ bắt đầu của mỗi việc chưa xong trong 14 ngày tới, kể cả khi đã đóng app. Bản chạy trên trình duyệt không có tính năng này.': 'Android will notify you before each unfinished task starts, for the next 14 days, even when the app is closed. The browser version does not have this feature.',
  'Quản lý · Phiên bản #': 'Manager · Version #', 'Quản lý · Phiên bản # · bản #': 'Manager · Version #1 · build #2',
  'Đang tắt nhắc việc.': 'Reminders are off.',
  'Chưa được cấp quyền thông báo. Hãy bật thông báo cho app trong cài đặt Android.': 'Notification permission has not been granted. Turn on notifications for the app in Android settings.',
  'Đã hẹn # nhắc việc sắp tới.': '# upcoming reminders scheduled.',
  'Thông báo thử sẽ hiện sau vài giây.': 'The test notification will appear in a few seconds.',
  'Máy này chưa hỗ trợ thông báo.': 'This device does not support notifications.',
  'Thông báo thử': 'Test notification', 'Nếu bạn thấy dòng này thì nhắc việc hoạt động.': 'If you can see this, reminders are working.',
  'Việc cần làm': 'Task',
  '# phút': '# min', '# ngày': '# day(s)'
});
for (const [vi, en] of [['Công ty', 'Work'], ['Cá nhân', 'Personal']]) for (const [u, e] of [['giờ', 'h'], ['phút', 'min'], ['ngày', 'd']]) EN['Bắt đầu lúc #:# · ' + vi + ' · còn # ' + u] = 'Starts at #1:#2 · ' + en + ' · in #3 ' + e;

EN['Lưu file sao lưu'] = 'Save backup file'; EN['Không tạo được file:'] = 'Could not create the file:';
EN[', bỏ qua bảng thiếu cột:'] = ', skipped tables with missing columns:'; EN['bỏ qua bảng thiếu cột:'] = 'skipped tables with missing columns:'; EN['(bảng đó trên Sheet được giữ nguyên)'] = '(those tables on the Sheet were left untouched)';

// ----- Chi tiêu mới (lưu trong máy, đồng bộ Sheet mới) -----
Object.assign(EN, {
  'Chi tiêu mới: mã kết nối Sheet "Chi tiêu"': 'New Spending: connection code of the Spending Sheet',
  'https://script.google.com/macros/s/.../exec#khóa': 'https://script.google.com/macros/s/.../exec#key', '⟳ Đồng bộ ngay': '⟳ Sync now',
  'Lưu trong máy (dùng được khi mất mạng) và đồng bộ hai chiều với Google Sheet Chi tiêu mới, giống Kế hoạch. Lấy mã ở menu Chi tiêu → Mã kết nối của Sheet mới.': 'Stored on the phone (works offline) and synced both ways with the new Spending Google Sheet, like Planning. Get the code from the menu of the new Sheet → Connection code.',
  'Chuyển sang Chi tiêu mới': 'Switch to new Spending', 'Quay lại cách cũ (script cũ)': 'Go back to the old way (old script)',
  'Mã kết nối Sheet Chi tiêu (đang dùng một mã, dán mã mới để thay)': 'Spending Sheet connection code (one is in use; paste a new one to replace it)', 'Mã kết nối Sheet Chi tiêu': 'Spending Sheet connection code',
  'Đang mở…': 'Opening…', 'Chưa nối Sheet': 'No Sheet', 'Đang đồng bộ': 'Syncing', 'Lỗi đồng bộ': 'Sync error', 'Chưa đồng bộ': 'Not synced', 'Đã đồng bộ': 'Synced',
  'Dán mã kết nối của Sheet Chi tiêu mới': 'Paste the connection code of the new Spending Sheet', 'App đang khởi động, thử lại sau vài giây': 'The app is starting, try again in a few seconds',
  'Đang tải dữ liệu từ Sheet mới về máy… (có thể mất 1 phút)': 'Downloading data from the new Sheet… (may take a minute)', 'Đang kiểm tra mã…': 'Checking the code…', 'Đang đồng bộ…': 'Syncing…',
  'Đã chuyển: # khoản, # kỳ. Đang mở lại…': 'Switched: #1 items, #2 periods. Reopening…',
  'Chưa đồng bộ lần nào.': 'Never synced.', 'Có thay đổi chưa gửi.': 'There are unsent changes.',
  'Bước 1 · Kỳ mới': 'Step 1 · New period',
  'App tự tạo kỳ khi sang tháng (Thứ 2 gần ngày 5, dài 4–5 tuần). Chỉ cần dùng mục này khi muốn đổi ngày bắt đầu hoặc số tuần.': 'The app creates a new period each month by itself (the Monday nearest the 5th, 4–5 weeks long). Use this only to change the start date or the number of weeks.',
  'Thứ 2 đầu tiên của kỳ': 'First Monday of the period', 'Tên kỳ (tự đặt theo tháng)': 'Period name (set from the month)',
  'Số còn lại cuối kỳ trước tự nối sang kỳ mới. Bỏ chọn lọ nào thì lọ đó bắt đầu từ 0.': 'What is left at the end of the last period carries over. Untick a jar to start it from 0.',
  'Tạo kỳ': 'Create period', 'Ghi một khoản thu (mục Lương) vào Nhật ký, vào tháng đã chọn.': 'Records an income item (Salary) in the Log, in the chosen month.',
  'Mỗi quỹ quản lý tách biệt, không tính vào các lọ. Đồng bộ lên trang Quỹ và Giao dịch quỹ của Sheet.': 'Each fund is kept separately and not counted in the jars. Synced to the Funds and Fund transactions pages of the Sheet.',
  'Lịch sử': 'History', 'Lọ 4 DH': 'Jar 4 Long-term', 'Lọ 1 Cần thiết': 'Jar 1 Necessities', 'Lọ 2 Tự do': 'Jar 2 Free', 'Lọ 3 Giáo dục': 'Jar 3 Education', 'Lọ 5 GT': 'Jar 5 Giving',
  'Đã lưu vào Nhật ký': 'Saved to the Log'
});
FRAG.unshift(
  [/^Đồng bộ lần cuối: (.*?)\. /, 'Last sync: $1. '], [/Có thay đổi chưa gửi\. /, 'There are unsent changes. '],
  [/(\d+) dòng trên Sheet bị từ chối \(xem cột "Ghi chú đồng bộ"\)\. /, '$1 Sheet rows were rejected (see the sync note column). '],
  [/^Đã đồng bộ: nhận (\d+) thay đổi từ Sheet/, 'Synced: received $1 changes from the Sheet'], [/, (\d+) dòng bị từ chối/, ', $1 rows rejected'],
  [/^Mã này không phải của Sheet Chi tiêu mới \(script trả về phiên bản "(.*)"\)\./, 'This code is not for the new Spending Sheet (the script reports version "$1").'],
  [/^Đã tạo kỳ (\S+) \((\d+) tuần từ (\S+)\)\. Số dư các lọ tự nối từ kỳ trước\./, 'Created period $1 ($2 weeks from $3). Jar balances carry over from the last period.'],
  [/^Đã tạo kỳ (\S+)\. /, 'Created period $1. '],
  [/Hủy = xóa khoản này \(muốn sửa: hủy rồi nhập lại, hoặc sửa ở trang Nhật ký của Sheet\)\./, 'Cancel = delete this item (to fix it: cancel and enter again, or edit it on the Log page of the Sheet).']
);
