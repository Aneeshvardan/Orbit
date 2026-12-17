from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import http.client, uuid, json, subprocess, threading, urllib.request, sys

ROOT = Path(__file__).resolve().parent
HOST = '127.0.0.1:8765'
URL = 'http://' + HOST
APPS = 'Calendar Notes Reminders Music Spotify Weather Calculator Maps Safari Finder Messages Photos Mail Pages Numbers Keynote Cursor'.split() + ['Google Chrome','System Settings']
MUSIC = {'play':'play','pause':'pause','next':'next track','previous':'previous track'}
busy = threading.Lock()

reminder_lock=threading.Lock()
def save_reminder(value):
    entry=json.loads(value)
    if not isinstance(entry,dict) or not isinstance(entry.get('id'),str): raise ValueError()
    if str(uuid.UUID(entry['id']))!=entry['id']: raise ValueError()
    if not isinstance(entry.get('title'),str) or not 1<=len(entry['title'])<=220: raise ValueError()
    if type(entry.get('done'))!=bool or type(entry.get('time')) not in (float,int): raise ValueError()
    if not 0<entry['time']<253402300800: raise ValueError()
    with reminder_lock:
        result=subprocess.run([str(ROOT/'OrbitReminders')],input=value,text=True,capture_output=True,timeout=90)
        return result.stdout.strip() or 'Check macOS Reminders permission and try again.'

def ollama(prompt):
    conn=http.client.HTTPConnection('127.0.0.1',11434,timeout=60)
    try:
        conn.request('GET','/api/tags')
        models=json.loads(conn.getresponse().read())['models']
        model=next((m['name'] for m in models if 'cloud' not in m['name'].lower() and 'embed' not in m['name'].lower()),None)
        if not model: return 'MODEL_OFFLINE'
        conn.request('POST','/api/show',json.dumps({'model':model}),{'Content-Type':'application/json'})
        info=json.loads(conn.getresponse().read())
        if not info.get('model_info') or info.get('remote_model') or info.get('remote_host'): return 'MODEL_OFFLINE'
        payload={'model':model,'stream':False,'prompt':prompt,'system':'You are Orbit. Be warm, direct and concise with occasional dry wit. For rewrites give only the edited text, preserving facts. You cannot access live information or perform actions.'}
        conn.request('POST','/api/generate',json.dumps(payload),{'Content-Type':'application/json'})
        return json.loads(conn.getresponse().read())['response'].strip() or 'MODEL_OFFLINE'
    except (OSError,ValueError,KeyError,http.client.HTTPException): return 'MODEL_OFFLINE'
    finally: conn.close()

def execute(data):
    action, value = data.get('action'), data.get('value')
    if not isinstance(value, str): raise ValueError()
    if action=='reminder': return save_reminder(value)
    if action=='ask':
        if not busy.acquire(False): return 'BUSY'
        try:
            reason='MODEL_OFFLINE'
            if (ROOT/'Ask').is_file():
                result=subprocess.run([str(ROOT/'Ask')],input=value[:6000],capture_output=True,text=True,timeout=55)
                if result.returncode==0 and result.stdout.strip(): return result.stdout.strip()
                if 'appleIntelligenceNotEnabled' in result.stdout: reason='MODEL_DISABLED'
                elif 'modelNotReady' in result.stdout: reason='MODEL_LOADING'
                elif result.returncode==1: return 'MODEL_REQUEST_FAILED'
            answer=ollama(value[:6000])
            return reason if answer=='MODEL_OFFLINE' else answer
        except (OSError,subprocess.TimeoutExpired): return 'MODEL_OFFLINE'
        finally: busy.release()
    if action=='settings' and value=='intelligence':
        subprocess.run(['/usr/bin/open','x-apple.systempreferences:com.apple.Siri-Settings.extension'],check=True,timeout=10)
        return 'Look for Apple Intelligence & Siri in System Settings.'
    if action=='open' and value in APPS:
        args=['/usr/bin/open','-a',value]
    elif action in ('Spotify','Music') and value in MUSIC:
        args=['/usr/bin/osascript','-e',f'tell application "{action}" to {MUSIC[value]}']
    else: raise ValueError()
    subprocess.run(args,check=True,timeout=20)
    return 'Opened '+value+'.' if action=='open' else 'Sent '+value+' to '+action+'.'

class Handler(BaseHTTPRequestHandler):
    def send(self,content,mime='text/plain'):
        self.send_response(200)
        self.send_header('Content-Type',mime+'; charset=utf-8')
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Frame-Options','DENY')
        self.send_header('Content-Length',str(len(content)))
        self.end_headers()
        self.wfile.write(content)
    def do_GET(self):
        if self.headers.get('Host')!=HOST: return self.send_error(403)
        name=self.path.split('?')[0]
        if name=='/health': return self.send(b'orbit-v3')
        if name in ('/','/index.html'): return self.send((ROOT/'index.html').read_bytes(),'text/html')
        if name in ('/assistant.js','/voice.js','/desk.js'): return self.send((ROOT/name[1:]).read_bytes(),'text/javascript')
        self.send_error(404)
    def do_POST(self):
        if (self.headers.get('Host')!=HOST or self.headers.get('Origin')!=URL or
            self.headers.get('Content-Type')!='application/json' or self.path!='/command'):
            return self.send_error(403)
        try:
            size=int(self.headers.get('Content-Length',0))
            if not 0<size<=48000: raise ValueError()
            data=json.loads(self.rfile.read(size))
            if not isinstance(data,dict): raise ValueError()
            answer=execute(data)
        except ValueError: return self.send_error(400)
        except subprocess.TimeoutExpired: answer='The request timed out.'
        except (OSError, subprocess.CalledProcessError): answer='Mac command failed. Check the app and macOS Automation permissions.'
        self.send(answer.encode())

def launch():
    try: subprocess.Popen(['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','--app='+URL],start_new_session=True)
    except OSError:
        subprocess.call(['/usr/bin/open',URL])

if __name__=='__main__':
    try: server=ThreadingHTTPServer(('127.0.0.1',8765),Handler)
    except OSError as error:
        try:
            with urllib.request.urlopen(URL+'/health',timeout=2) as response:
                if response.read(20)==b'orbit-v3':
                    launch()
                    sys.exit()
        except OSError: pass
        sys.exit(f'Could not start Orbit: {error}. If the port is in use, close the previous Orbit server window.')
    print('Orbit is running at',URL,'— leave this window open.')
    threading.Timer(.4,launch).start()
    try: server.serve_forever()
    except KeyboardInterrupt: server.server_close()
