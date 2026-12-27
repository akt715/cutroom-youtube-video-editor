import {spawnSync,spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {dirname} from 'node:path'
process.chdir(dirname(fileURLToPath(import.meta.url)))
if(!process.argv.includes('--basic')){
 try{await import('./restore.mjs')}
 catch(e){console.warn('Some optional AI models could not be restored. Editing is still available. Run npm run setup when online.\n'+e.message)}
}
const packaged=spawnSync('python3',['package-source.py'],{stdio:'inherit'})
if(packaged.status!==0)console.warn('Source archive unavailable. Check Python 3 and available storage.')
const server=spawn('python3',['-m','http.server','8080','--bind','127.0.0.1','--directory','dist'],{stdio:'inherit'})
server.on('error',()=>{console.error('Install Python 3 to run Cutroom.');process.exitCode=1})
server.on('exit',code=>{process.exitCode=code??0})
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>server.kill(signal))
