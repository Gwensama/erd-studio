# tạo app/index.html (dùng font đóng kèm) từ bản web
import re
s=open('web/index.html',encoding='utf-8').read()
s=re.sub(r'<link rel="preconnect"[^>]*>\n','',s)
s,n=re.subn(r'<link rel="stylesheet" href="https://fonts.googleapis[^>]*>','<link rel="stylesheet" href="fonts.css">',s)
assert n==1
open('app/index.html','w',encoding='utf-8').write(s)
