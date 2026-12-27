import {replace,fetchVerified} from './build-speech.mjs'
import {createHash} from 'node:crypto'
import fs from 'node:fs'
const path='dist/ml/matte.onnx'
const sha='07c308cf0fc7e6e8b2065a12ed7fc07e1de8febb7dc7839d7b7f15dd66584df9'
const match=data=>createHash('sha256').update(data).digest('hex')===sha
if(!fs.existsSync(path)||!match(fs.readFileSync(path))){
 replace(path,await fetchVerified('https://huggingface.co/Xenova/modnet/resolve/fa2fa546052fba4c08921230a26cc69a333fca12/onnx/model.onnx','portrait model',match))
}
console.log('Portrait and speech models are ready.')
