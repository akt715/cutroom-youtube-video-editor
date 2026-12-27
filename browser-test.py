"""Run from the repository root. No external media or existing profile required."""
import os, subprocess, tempfile, threading, functools
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

handler = functools.partial(SimpleHTTPRequestHandler, directory='dist')
with tempfile.TemporaryDirectory() as folder, ThreadingHTTPServer(('127.0.0.1', 0), handler) as server:
 threading.Thread(target=server.serve_forever,daemon=True).start()
 source=Path(folder)/'sample.webm'
 subprocess.run(['ffmpeg','-v','error','-f','lavfi','-i','testsrc2=size=320x180:rate=24:duration=5',
                 '-f','lavfi','-i','sine=frequency=440:duration=5','-c:v','libvpx','-speed','7','-c:a','libopus',str(source)],check=True)
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN'),args=['--disable-dev-shm-usage','--disable-gpu'])
  ctx=b.new_context(viewport={'width':1194,'height':834},has_touch=True)
  errors=[]
  def page():
   p=ctx.new_page()
   p.on('pageerror',lambda err:errors.append(str(err)))
   p.set_default_timeout(6500)
   p.goto(f'http://127.0.0.1:{server.server_port}/',wait_until='networkidle')
   return p
  def tap(p,name):p.locator('[data-a="'+name+'"]:visible').first.tap()
  def saved(p):p.wait_for_function("document.querySelector('#saved').textContent.includes('Saved locally')")
  def name(p,label):
   tap(p,'projects')
   p.locator('#rename').fill(label)
   tap(p,'rename')
  try:
   p=page()
   saved(p)
   p.locator('#files').set_input_files(str(source))
   p.locator('dialog [data-a=close]').first.wait_for()
   tap(p,'close')
   saved(p)
   tap(p,'play')
   p.wait_for_function("document.querySelector('video').currentTime>.8")
   tap(p,'play')
   tap(p,'split')
   saved(p)
   print('import, playback, split',p.locator('output').inner_text())
   name(p,'First')
   saved(p)
   q=page()
   saved(q)
   assert q.locator('#name').inner_text()=='First'
   name(p,'Latest')
   saved(p)
   name(q,'Stale')
   q.wait_for_function("document.querySelector('#saved').textContent.includes('Unsaved')")
   tap(q,'projects');tap(q,'recover')
   q.wait_for_function("document.querySelector('#name').textContent==='Stale recovered'")
   saved(q)
   tap(q,'projects')
   assert 'Latest' in q.locator('dialog').inner_text()
   tap(q,'close')
   q.reload(wait_until='networkidle')
   assert q.locator('#name').inner_text()=='Stale recovered'
   tap(q,'play')
   q.wait_for_function("document.querySelector('video').currentTime>1.2")
   tap(q,'play')
   print('PASS conflict, recover, reload and media playback')
   q.evaluate("window.originalPut=IDBObjectStore.prototype.put;void (IDBObjectStore.prototype.put = new Proxy(IDBObjectStore.prototype.put, {apply(target, self, args){if(self.name==='files')throw new DOMException('test','QuotaExceededError');return Reflect.apply(target,self,args)}}))")
   q.locator('#files').set_input_files('dist/touch.png')
   q.wait_for_function("document.querySelector('#saved').textContent.includes('Unsaved')")
   tap(q,'projects');tap(q,'retry')
   q.locator('dialog [data-a=retry]').wait_for()
   print('PASS simulated storage error keeps edit open')
   q.evaluate("void (IDBObjectStore.prototype.put = window.originalPut)")
   tap(q,'retry')
   saved(q)
   print('PASS storage recovery retry')
   assert not errors,errors
  except:
   for pp in ctx.pages: print(pp.locator('body').inner_text()[:520])
   print(errors)
   raise
  finally:b.close()
