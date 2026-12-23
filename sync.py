# tạo app/index.html từ bản web (font đã nhúng sẵn trong file, không tải gì từ mạng)
s = open('web/index.html', encoding='utf-8').read()
# bộ tự cập nhật chỉ nhận file kết thúc bằng </html>
assert 'fonts.googleapis' not in s and s.rstrip().endswith('</html>')
open('app/index.html', 'w', encoding='utf-8').write(s)
