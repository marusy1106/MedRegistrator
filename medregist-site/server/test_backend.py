import importlib.util
import json
import os
import tempfile
import unittest
from unittest.mock import patch

spec=importlib.util.spec_from_file_location('backend',os.path.join(os.path.dirname(__file__),'backend.py'))
b=importlib.util.module_from_spec(spec);spec.loader.exec_module(b)
class Leads(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();b.DB=self.tmp.name+'/leads.db';b.SALT='test-secret'*8;b.init_db()
        self.data={'client_request_id':'a','name':'Тест','contact':'test@example.invalid','product_name':'=secret','consent':True,'service':b.SERVICES[0],'faq_id':'faq-1'}
    def tearDown(self): self.tmp.cleanup()
    def test_durable_dedup(self):
        x=b.accept(self.data,'127.0.0.1');y=b.accept(dict(self.data,client_request_id='b'),'127.0.0.1');self.assertEqual(x['id'],y['id'])
        with b.connect() as c:
            self.assertEqual(c.execute('SELECT COUNT(*) FROM leads').fetchone()[0],1)
            self.assertEqual(c.execute('SELECT count FROM exports').fetchone()[0],1)
    def test_spam(self):
        with self.assertRaises(ValueError): b.accept(dict(self.data,website='spam'),'127.0.0.1')
        with self.assertRaises(ValueError): b.accept(dict(self.data,consent=False),'127.0.0.1')
    def test_failure_retains_queue(self):
        b.accept(self.data,'127.0.0.1')
        with b.connect() as c:c.execute("UPDATE exports SET day='2026-01-01'")
        with patch.dict(os.environ,{'EXPORT_ANONYMOUS_AGGREGATES':'true','APPS_SCRIPT_URL':'https://script.google.com/macros/s/test/exec','APPS_SCRIPT_TOKEN':'x'*64}),patch('urllib.request.urlopen',side_effect=OSError): b.export_once()
        with b.connect() as c:
            row=c.execute('SELECT * FROM exports').fetchone();self.assertEqual(row['sent_version'],0);self.assertEqual(row['attempts'],1)
    def test_export_allowlist(self):
        b.accept(self.data,'127.0.0.1')
        with b.connect() as c:c.execute("UPDATE exports SET day='2026-01-01'")
        packets=[]
        class Reply:
            def __enter__(self):return self
            def __exit__(self,*args):pass
            def read(self,*args):return b'{"accepted":true,"version":1}'
        def send(req,**kw):packets.append(json.loads(req.data));return Reply()
        with patch.dict(os.environ,{'EXPORT_ANONYMOUS_AGGREGATES':'true','APPS_SCRIPT_URL':'https://script.google.com/macros/s/test/exec','APPS_SCRIPT_TOKEN':'x'*64}),patch('urllib.request.urlopen',side_effect=send): b.export_once()
        self.assertEqual(set(packets[0]),{'token','day','service','source','count','version'})
        self.assertNotIn('secret',json.dumps(packets))
        with b.connect() as c:self.assertEqual(c.execute('SELECT sent_version FROM exports').fetchone()[0],1)
if __name__=='__main__':unittest.main()
