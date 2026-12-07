# Builds apps-script/Index.html: the whole game in one file for Apps Script.
import re, pathlib
root = pathlib.Path(__file__).parent
html = (root / 'index.html').read_text()
css = (root / 'css/style.css').read_text()
html = html.replace('<link rel="stylesheet" href="css/style.css">', '<style>\n' + css + '\n</style>')
def inline(m):
    src = (root / m.group(1)).read_text()
    assert '</script' not in src.lower(), m.group(1)
    return '<script>\n/* ' + m.group(1) + ' */\n' + src + '\n</script>'
html = re.sub(r'<script src="([^"]+)"></script>', inline, html)
assert 'src="js/' not in html and 'href="css/' not in html
(root / 'apps-script/Index.html').write_text(html)
print('Index.html', len(html.encode()), 'bytes')
