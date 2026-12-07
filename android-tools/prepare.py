#!/usr/bin/env python3
"""Chạy trong thư mục build/ sau `npx cap add android`: gắn số phiên bản, quyền thông báo, biểu tượng.
Dùng: python3 prepare.py <thư mục-app-gốc> <versionName> <versionCode>"""
import os, re, sys
from PIL import Image, ImageDraw

src, vname, vcode = sys.argv[1], sys.argv[2], int(sys.argv[3])
A = 'android/app'

# 1) số phiên bản
g = open(A + '/build.gradle', encoding='utf-8').read()
g, n1 = re.subn(r'versionCode\s+\d+', 'versionCode %d' % vcode, g, count=1)
g, n2 = re.subn(r'versionName\s+"[^"]*"', 'versionName "%s"' % vname, g, count=1)
if not (n1 and n2): sys.exit('Không tìm thấy versionCode/versionName trong build.gradle')
open(A + '/build.gradle', 'w', encoding='utf-8').write(g)

# 2) quyền: thông báo (Android 13+), báo thức chính xác, khởi động lại máy
mf = A + '/src/main/AndroidManifest.xml'
m = open(mf, encoding='utf-8').read()
need = ['POST_NOTIFICATIONS', 'SCHEDULE_EXACT_ALARM', 'RECEIVE_BOOT_COMPLETED', 'VIBRATE', 'WAKE_LOCK']
add = ''.join('    <uses-permission android:name="android.permission.%s" />\n' % p for p in need if 'android.permission.%s"' % p not in m)
if add:
    if '<application' not in m: sys.exit('AndroidManifest không có <application>')
    m = m.replace('<application', add.lstrip() + '    <application', 1)
open(mf, 'w', encoding='utf-8').write(m)

# 3) biểu tượng ứng dụng từ icon của app
big, mask = Image.open(src + '/icon-512.png').convert('RGBA'), Image.open(src + '/icon-maskable-512.png').convert('RGBA')
res = A + '/src/main/res'
dens = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}
def circle(im):
    mk = Image.new('L', im.size, 0); ImageDraw.Draw(mk).ellipse((0, 0) + im.size, fill=255); out = im.copy(); out.putalpha(mk); return out
for d, k in dens.items():
    os.makedirs('%s/mipmap-%s' % (res, d), exist_ok=True)
    s = int(48 * k); big.resize((s, s), Image.LANCZOS).save('%s/mipmap-%s/ic_launcher.png' % (res, d))
    circle(big.resize((s, s), Image.LANCZOS)).save('%s/mipmap-%s/ic_launcher_round.png' % (res, d))
    f = int(108 * k); mask.resize((f, f), Image.LANCZOS).save('%s/mipmap-%s/ic_launcher_foreground.png' % (res, d))
    # biểu tượng nhỏ trên thanh trạng thái: nền trong suốt, nét trắng (hộp + dấu tích)
    z = int(24 * k); os.makedirs('%s/drawable-%s' % (res, d), exist_ok=True)
    im = Image.new('RGBA', (z * 4, z * 4), (0, 0, 0, 0)); dr = ImageDraw.Draw(im); w = z * 4
    dr.rounded_rectangle((w * .1, w * .1, w * .9, w * .9), radius=w * .18, outline=(255, 255, 255, 255), width=int(w * .09))
    dr.line([(w * .3, w * .52), (w * .45, w * .67), (w * .72, w * .35)], fill=(255, 255, 255, 255), width=int(w * .10), joint='curve')
    im.resize((z, z), Image.LANCZOS).save('%s/drawable-%s/ic_stat_quanly.png' % (res, d))
print('Đã chuẩn bị: versionName=%s versionCode=%d' % (vname, vcode))
