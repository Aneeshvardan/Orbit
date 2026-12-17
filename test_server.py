import json,uuid,unittest
from unittest.mock import patch
import server

class Tests(unittest.TestCase):
    def setUp(self):
        self.entry=dict(id=str(uuid.uuid4()),title='Get milk',time=2000000000,done=False)
    @patch('server.subprocess.run')
    def test_reminders(self,run):
        run.return_value.stdout='OK'
        self.assertEqual(server.save_reminder(json.dumps(self.entry)),'OK')
        self.assertEqual(json.loads(run.call_args.kwargs['input']),self.entry)
        for key,bad in [('id','invalid'),('time',-50),('done',1),('title','')]:
            with self.assertRaises(ValueError): server.save_reminder(json.dumps({**self.entry,key:bad}))
        run.assert_called_once()
    @patch('server.subprocess.run')
    def test_settings(self,run):
        server.execute(dict(action='settings',value='intelligence'))
        self.assertEqual(run.call_args.args[0][0],'/usr/bin/open')
        with self.assertRaises(ValueError): server.execute(dict(action='open',value='unknown'))
        run.assert_called_once()
    @patch('server.ollama',return_value='MODEL_OFFLINE')
    @patch('server.subprocess.run')
    def test_disabled(self,run,ollama):
        run.return_value.returncode=2
        run.return_value.stdout='appleIntelligenceNotEnabled'
        self.assertEqual(server.execute(dict(action='ask',value='hi')),'MODEL_DISABLED')
    @patch('server.http.client.HTTPConnection')
    def test_local_model(self,connection):
        connection.return_value.getresponse.return_value.read.side_effect=[
            b'{"models":[{"name":"example"}]}',b'{"model_info":{"a":1}}',b'{"response":"hi"}']
        self.assertEqual(server.ollama('hello'),'hi')
        connection.assert_called_with('127.0.0.1',11434,timeout=60)
    @patch('server.http.client.HTTPConnection')
    def test_remote_skipped(self,connection):
        connection.return_value.getresponse.return_value.read.side_effect=[
            b'{"models":[{"name":"example"}]}',b'{"remote_host":"remote","model_info":{"a":1}}']
        self.assertEqual(server.ollama('hello'),'MODEL_OFFLINE')
        self.assertEqual(connection.return_value.request.call_count,2)
if __name__=='__main__': unittest.main()
