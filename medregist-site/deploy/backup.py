#!/usr/bin/python3
import os, sqlite3, time
from pathlib import Path
os.umask(0o077)
dest = Path('/var/backups/medregist')
dest.mkdir(mode=0o700, parents=True, exist_ok=True)
source = Path('/var/lib/medregist/leads.sqlite3')
if not source.is_file(): raise SystemExit('Database not found')
target = dest / time.strftime('leads-%Y%m%d-%H%M%S.sqlite3', time.gmtime())
try:
    with sqlite3.connect(f'file:{source}?mode=ro', uri=True) as db, sqlite3.connect(target) as backup:
        db.backup(backup)
        if backup.execute('PRAGMA integrity_check').fetchone()[0] != 'ok': raise RuntimeError('backup integrity check failed')
except Exception:
    target.unlink(missing_ok=True)
    raise
for old in dest.glob('leads-*.sqlite3'):
    if old.stat().st_mtime < time.time() - 30*86400: old.unlink()
