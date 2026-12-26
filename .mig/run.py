import re, sys, os, subprocess, glob

def split_sql(sql):
    stmts, buf, i, n = [], [], 0, len(sql)
    dollar = None
    quote = None
    while i < n:
        c = sql[i]
        if dollar:
            if sql.startswith(dollar, i):
                buf.append(dollar); i += len(dollar); dollar = None; continue
            buf.append(c); i += 1; continue
        if quote:
            buf.append(c)
            if c == quote:
                if i+1 < n and sql[i+1] == quote:
                    buf.append(sql[i+1]); i += 2; continue
                quote = None
            i += 1; continue
        if c == '-' and sql.startswith('--', i):
            j = sql.find('\n', i); j = n if j == -1 else j
            buf.append(sql[i:j]); i = j; continue
        if c == '/' and sql.startswith('/*', i):
            j = sql.find('*/', i); j = n if j == -1 else j+2
            buf.append(sql[i:j]); i = j; continue
        if c == '$':
            m = re.match(r"\$[A-Za-z_0-9]*\$", sql[i:])
            if m:
                dollar = m.group(0); buf.append(dollar); i += len(dollar); continue
        if c in ("'", '"'):
            quote = c; buf.append(c); i += 1; continue
        if c == ';':
            stmts.append(''.join(buf)); buf = []; i += 1; continue
        buf.append(c); i += 1
    if ''.join(buf).strip():
        stmts.append(''.join(buf))
    out = []
    for s in stmts:
        s = s.strip()
        if not s: continue
        body = '\n'.join(l for l in s.splitlines() if not l.strip().startswith('--')).strip()
        if body:
            out.append(s)
    return out

SKIP = re.compile(r"\b(cron\.|vault\.|net\.http|storage\.(objects|buckets)|pg_net|supabase_realtime)\b", re.I)
AUTH_TRIGGER = re.compile(r"TRIGGER[\s\S]*?ON\s+auth\.users", re.I)

url = os.environ['SUPABASE_DB_URL']
fails = 0
for f in sys.argv[1:]:
    sql = open(f).read()
    for idx, st in enumerate(split_sql(sql)):
        if SKIP.search(st) or AUTH_TRIGGER.search(st):
            continue
        tag = '$stq%d$' % idx
        while tag in st:
            tag = tag[:-1] + 'x$'
        p = subprocess.run(['psql', url, '-q', '-v', 'ON_ERROR_STOP=1', '-c',
                            "SELECT public.__setup_exec(%s%s%s);" % (tag, st, tag)],
                           capture_output=True, text=True)
        if p.returncode != 0:
            msg = ' | '.join(l for l in (p.stderr or '').splitlines() if 'ERROR' in l)[:200]
            if 'already exists' in msg or 'skipping' in msg:
                continue
            fails += 1
            print('FAIL %s#%d: %s' % (os.path.basename(f), idx, msg))
            print('   SQL: %s' % ' '.join(st.split())[:150])
print('TOTAL_FAILS', fails)
