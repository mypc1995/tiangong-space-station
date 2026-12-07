import re, sys, os

p = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'dist', 'tiangong-viewer.html')
s = open(p, encoding='utf-8').read()
print('bytes', len(s))

pats = [
    ('src=http', r'src\s*=\s*["\']https?:'),
    ('href=http', r'href\s*=\s*["\']https?:'),
    ('css url(http)', r'url\(\s*["\']?https?:'),
    ('fetch(', r'\bfetch\s*\('),
    ('XHR', r'XMLHttpRequest'),
    ('importScripts', r'importScripts'),
    ('new Worker', r'new\s+Worker\s*\('),
    ('Image src', r'\.src\s*=\s*["\']https?:'),
]
for name, pat in pats:
    print('%-14s %d' % (name, len(re.findall(pat, s))))

urls = sorted(set(re.findall(r'https?://[^\s"\'`)<>\\]+', s)))
print('distinct urls', len(urls))
for u in urls[:60]:
    print('  ', u)
