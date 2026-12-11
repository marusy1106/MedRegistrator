"""Python 3.11+, SQLite. Deploy on a Russian server behind HTTPS nginx."""
import hashlib
import hmac
import json
import os
import secrets
import sqlite3
import threading
import time
import urllib.request
import uuid
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ENV = Path(__file__).with_name('.env')
if ENV.exists():
    for line in ENV.read_text().splitlines():
        if line.strip() and not line.lstrip().startswith('#'):
            key, value = line.split('=', 1)
            os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))
DB = os.environ.get('LEADS_DB', str(Path(__file__).parent / 'private/leads.sqlite3'))
ORIGIN = os.environ.get('SITE_ORIGIN', 'https://medregist-2026.tidyhull128.chatgpt.site')
SALT = os.environ.get('LOCAL_HASH_SECRET', '')
RU = os.environ.get('PRIMARY_STORAGE_RU_CONFIRMED') == 'true'
TZ = timezone(timedelta(hours=3))
SERVICES = ['Регистрация медицинских изделий под ключ', 'Получение регистрационного удостоверения',
 'Внесение изменений в регистрационное удостоверение', 'Разработка регистрационного досье',
 'Разработка технической и эксплуатационной документации', 'Сопровождение технических испытаний',
 'Сопровождение токсикологических исследований', 'Сопровождение клинических испытаний',
 'Регистрация программного обеспечения как медицинского изделия', 'Регистрация медицинских изделий иностранного производства',
 'Консультация по регистрации медицинских изделий']
ALIASES = {'Регистрация под ключ': SERVICES[0], 'Внесение изменений': SERVICES[2],
 'Разработка документации': SERVICES[4], 'Испытания и исследования': SERVICES[5],
 'Регистрация медицинского ПО': SERVICES[8], 'Консультация': SERVICES[10]}

def connect():
    c = sqlite3.connect(DB, timeout=20)
    c.row_factory = sqlite3.Row
    c.execute('PRAGMA journal_mode=WAL')
    c.execute('PRAGMA synchronous=FULL')
    return c

def init_db():
    Path(DB).parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    with connect() as c:
        c.executescript('''
        CREATE TABLE IF NOT EXISTS leads(id TEXT PRIMARY KEY, created_at TEXT NOT NULL,
          request_key TEXT UNIQUE, fingerprint TEXT NOT NULL, payload TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'Новая');
        CREATE INDEX IF NOT EXISTS lead_dedup ON leads(fingerprint,created_at);
        CREATE TABLE IF NOT EXISTS rate_limits(key TEXT PRIMARY KEY, window INTEGER, count INTEGER);
        CREATE TABLE IF NOT EXISTS exports(bucket TEXT PRIMARY KEY, day TEXT, service TEXT, source TEXT,
          count INTEGER NOT NULL, version INTEGER NOT NULL, sent_version INTEGER DEFAULT 0,
          attempts INTEGER DEFAULT 0, next_attempt REAL DEFAULT 0, last_error TEXT);
        ''')
    os.chmod(DB, 0o600)

def digest(value):
    return hmac.new(SALT.encode(), value.encode(), hashlib.sha256).hexdigest()

def text(value, limit):
    if not isinstance(value, str) or len(value) > limit:
        raise ValueError('invalid_field')
    return value.strip()

def accept(data, ip):
    if not isinstance(data, dict) or data.get('consent') is not True or data.get('website'):
        raise ValueError('invalid_consent_or_spam')
    name = text(data.get('name', ''), 150)
    contact = text(data.get('contact', ''), 254)
    product = text(data.get('product_name', ''), 2000)
    if not name or not product or not contact or not ('@' in contact or sum(x.isdigit() for x in contact) >= 7):
        raise ValueError('invalid_fields')
    for field in ['comment', 'organization']:
        text(data.get(field) or '', 4000)
    service = ALIASES.get(data.get('service'), data.get('service'))
    if service not in SERVICES:
        service = SERVICES[10]
    # Never export free text, URLs, UTM, yclid, contact or local lead IDs.
    source = 'FAQ' if data.get('faq_id') in ['faq-' + str(i) for i in range(1, 10)] else ('Калькулятор' if data.get('form_name') == 'calculator' else 'Форма')
    request_key = text(data.get('client_request_id', ''), 100)
    if not request_key:
        raise ValueError('missing_request_id')
    now = datetime.now(TZ)
    stamp = now.isoformat()
    fp = digest(contact.casefold() + '\n' + product.casefold() + '\n' + service)
    bucket = hashlib.sha256((now.date().isoformat() + service + source).encode()).hexdigest()
    payload = dict(data, name=name, contact=contact, product_name=product, service=service,
                   received_at=stamp, consent_version='lead-request-v1', consent_received_at=stamp)
    with connect() as c:
        c.execute('BEGIN IMMEDIATE')
        old = c.execute('SELECT id FROM leads WHERE request_key=? OR (fingerprint=? AND created_at>=?)',
                        (request_key, fp, (now-timedelta(minutes=10)).isoformat())).fetchone()
        if old:
            return {'accepted': True, 'id': old['id'], 'duplicate': True}
        key, window = digest(ip), int(time.time() // 3600)
        c.execute('INSERT INTO rate_limits VALUES(?,?,1) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN window=excluded.window THEN count+1 ELSE 1 END, window=excluded.window', (key, window))
        if c.execute('SELECT count FROM rate_limits WHERE key=?', (key,)).fetchone()[0] > 10:
            raise ValueError('rate_limit')
        lead_id = str(uuid.uuid4())
        c.execute('INSERT INTO leads(id,created_at,request_key,fingerprint,payload) VALUES(?,?,?,?,?)',
                  (lead_id, stamp, request_key, fp, json.dumps(payload, ensure_ascii=False)))
        c.execute('INSERT INTO exports(bucket,day,service,source,count,version) VALUES(?,?,?,?,1,1) ON CONFLICT(bucket) DO UPDATE SET count=count+1,version=version+1',
                  (bucket, now.date().isoformat(), service, source))
    return {'accepted': True, 'id': lead_id}

def export_once():
    url, token = os.environ.get('APPS_SCRIPT_URL', ''), os.environ.get('APPS_SCRIPT_TOKEN', '')
    if not url or len(token) < 32 or not os.environ.get('EXPORT_ANONYMOUS_AGGREGATES') == 'true':
        return
    if not url.startswith('https://script.google.com/macros/s/') or not url.endswith('/exec'):
        return
    # Only completed days. No real-time visitor tracking in Google.
    with connect() as c:
        rows = c.execute('SELECT * FROM exports WHERE version>sent_version AND day<? AND next_attempt<=? LIMIT 20',
                         (datetime.now(TZ).date().isoformat(), time.time())).fetchall()
    for row in rows:
        packet = {'token': token, 'day': row['day'], 'service': row['service'],
                  'source': row['source'], 'count': row['count'], 'version': row['version']}
        try:
            request = urllib.request.Request(url, data=json.dumps(packet, ensure_ascii=False).encode(),
                       headers={'Content-Type': 'application/json'}, method='POST')
            with urllib.request.urlopen(request, timeout=20) as response:
                result = json.loads(response.read(4096))
            if result.get('accepted') is not True or result.get('version') != row['version']:
                raise ValueError('not_acknowledged')
            with connect() as c:
                c.execute('UPDATE exports SET sent_version=MAX(sent_version,?),attempts=0,next_attempt=0,last_error=NULL WHERE bucket=?', (row['version'], row['bucket']))
        except Exception:
            # Do not log request content, tokens, URLs or personal data.
            with connect() as c:
                c.execute('UPDATE exports SET attempts=attempts+1,next_attempt=?,last_error=? WHERE bucket=?',
                          (time.time()+min(86400,60*2**min(row['attempts'],10))+secrets.randbelow(30), 'delivery_failed', row['bucket']))

def worker():
    while True:
        try:
            export_once()
        except Exception:
            print('export_worker_failed', flush=True)
        time.sleep(30)

class Handler(BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def reply(self, status, value):
        body = json.dumps(value).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Cache-Control', 'no-store')
        if self.headers.get('Origin') == ORIGIN:
            self.send_header('Access-Control-Allow-Origin', ORIGIN)
            self.send_header('Vary', 'Origin')
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(204)
        if self.headers.get('Origin') == ORIGIN:
            self.send_header('Access-Control-Allow-Origin', ORIGIN)
            self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
            self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.end_headers()

    def do_POST(self):
        if self.path != '/api/leads':
            return self.reply(404, {'accepted': False})
        if not RU or len(SALT) < 32:
            return self.reply(503, {'accepted': False, 'error': 'storage_not_configured'})
        if self.headers.get('Origin') != ORIGIN:
            return self.reply(403, {'accepted': False})
        try:
            length = int(self.headers.get('Content-Length', '0'))
            if not 0 < length <= 32768:
                return self.reply(413, {'accepted': False})
            data = json.loads(self.rfile.read(length))
            # nginx overwrites X-Real-IP, and listens publicly while this service binds localhost.
            result = accept(data, self.headers.get('X-Real-IP', self.client_address[0]))
            return self.reply(201, result)
        except (ValueError, TypeError, json.JSONDecodeError):
            return self.reply(400, {'accepted': False, 'error': 'invalid_request'})
        except Exception:
            return self.reply(503, {'accepted': False, 'error': 'storage_failed'})

if __name__ == '__main__':
    os.umask(0o077)
    init_db()
    threading.Thread(target=worker, daemon=True).start()
    ThreadingHTTPServer(('127.0.0.1', int(os.environ.get('PORT','3001'))), Handler).serve_forever()
