"""Generate public endpoint configuration, never copying Google credentials to dist."""
import json
from pathlib import Path
from urllib.parse import urlsplit
import backend
import os

def configure():
    origin = os.environ.get('BACKEND_PUBLIC_ORIGIN', '').rstrip('/')
    parts = urlsplit(origin)
    if not backend.RU:
        raise SystemExit('Confirm Russian primary storage before connecting forms.')
    if parts.scheme != 'https' or not parts.hostname or parts.path or parts.query or parts.fragment or parts.username or parts.port not in (None,443):
        raise SystemExit('Set BACKEND_PUBLIC_ORIGIN to the HTTPS origin of the Russian server.')
    if len(backend.SALT) < 32 or not os.environ.get('LEADS_DB'):
        raise SystemExit('Set LEADS_DB and LOCAL_HASH_SECRET on the Russian server.')
    root = Path(__file__).resolve().parent.parent
    target = root/'dist/assets/runtime-config.js'
    config = {'leadEndpoint': origin+'/api/leads', 'yandexMetrikaId': ''}
    target.write_text('window.MEDREGIST_CONFIG='+json.dumps(config)+';\n')
    print('All existing data-lead-form forms configured for one backend endpoint. Publish dist after verification.')

if __name__ == '__main__':
    configure()
