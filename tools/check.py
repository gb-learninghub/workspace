#!/usr/bin/env python3
"""Kiểm nhanh LMS trước khi đẩy lên GitHub. Chỉ đọc, không sửa file nào.

Chạy:  python3 tools/check.py
Thoát mã 1 nếu có LỖI. CẢNH BÁO thì chỉ báo, không chặn.
"""
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ASSET = re.compile(r'<(?:script[^>]*\ssrc|link[^>]*\shref)=["\']([^"\']+)["\']', re.I)
ALLOWED_PX = {12, 13, 14, 15, 16, 18, 20}

errors, warns = [], []


def git(*args):
    r = subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True)
    return r.stdout if r.returncode == 0 else None


def local_assets(html_text):
    """Trả về [(đường dẫn file, v hoặc None)] cho asset nội bộ."""
    out = []
    for m in ASSET.finditer(html_text):
        url = m.group(1)
        if re.match(r'^(https?:)?//|^data:|^#|^mailto:', url):
            continue
        path, _, query = url.partition('?')
        v = re.search(r'(?:^|&)v=([^&]+)', query)
        out.append((path, v.group(1) if v else None))
    return out


pages = sorted(ROOT.glob('*.html'))

# 1. File tham chiếu có tồn tại không, và có ?v= không
versions = {}  # file -> {v: [trang]}
for page in pages:
    for path, v in local_assets(page.read_text(encoding='utf-8')):
        if not (ROOT / path).exists():
            errors.append(f'{page.name}: gọi {path} nhưng không có file')
            continue
        if path.endswith(('.js', '.css')):
            if v is None:
                warns.append(f'{page.name}: {path} thiếu ?v=')
            versions.setdefault(path, {}).setdefault(v, []).append(page.name)

# 2. Cùng một file mà các trang ghi ?v= khác nhau
for path, vs in versions.items():
    if len(vs) > 1:
        detail = '; '.join(f'v={k}: {", ".join(p)}' for k, p in vs.items())
        errors.append(f'{path} có nhiều số ?v= khác nhau ({detail})')

# 3. File js/css đã sửa (so với commit gần nhất) mà ?v= chưa tăng
if git('rev-parse', '--git-dir') is not None:
    changed = (git('diff', '--name-only', 'HEAD') or '').split()
    for path in changed:
        if path not in versions:
            continue
        old_vs = set()
        for page in pages:
            old = git('show', f'HEAD:{page.name}')
            if old is None:
                continue
            for p, v in local_assets(old):
                if p == path:
                    old_vs.add(v)
        new_vs = set(versions[path].keys())
        if old_vs and new_vs <= old_vs:
            errors.append(f'{path} đã sửa nhưng ?v= chưa tăng (vẫn {", ".join(map(str, sorted(new_vs, key=str)))})')

# 4. Thang cỡ chữ trong css/js gốc (chỉ cảnh báo)
skip_dirs = {'ac08', 'ac09', 'ac10', 'ac11', 'ac12', 'ielts', 'toeic', 'gt', 'tools'}
size_re = re.compile(r'font-size\s*:\s*(\d+(?:\.\d+)?)px')
bad = {}
for f in sorted(ROOT.glob('*.css')) + sorted(ROOT.glob('*.js')) + pages:
    if f.name == 'tailwind.css':
        continue
    text = f.read_text(encoding='utf-8')
    for m in size_re.finditer(text):
        n = float(m.group(1))
        if n < 24 and n not in ALLOWED_PX:
            bad.setdefault(f.name, []).append(m.group(1))
for name, vals in bad.items():
    uniq = sorted(set(vals), key=float)
    warns.append(f'{name}: {len(vals)} chỗ cỡ chữ ngoài thang ({", ".join(uniq)}px)')

# 5. Khoá bí mật lỡ dán vào repo
secret_re = re.compile(r'service_role|sbp_[A-Za-z0-9]{20,}|\b\d{8,10}:[A-Za-z0-9_-]{30,}\b|sk-[A-Za-z0-9]{20,}')
for f in sorted(ROOT.glob('*.js')) + sorted(ROOT.glob('*.css')) + pages:
    if secret_re.search(f.read_text(encoding='utf-8')):
        errors.append(f'{f.name}: có chuỗi giống khoá bí mật, kiểm ngay')

for w in warns:
    print('CẢNH BÁO', w)
for e in errors:
    print('LỖI     ', e)
print(f'\n{len(errors)} lỗi, {len(warns)} cảnh báo, đã kiểm {len(pages)} trang.')
print('Chưa kiểm: cú pháp js (cần node), link bài học trong Supabase.')
sys.exit(1 if errors else 0)
