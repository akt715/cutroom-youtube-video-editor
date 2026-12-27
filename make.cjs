let out={}
const icons=require('lucide').icons
for(const n of 'Undo2 Redo2 ChevronDown ChevronLeft ChevronRight CircleCheck Upload Download Images Video Image Type Captions Music2 CircleHelp Sparkles Plus Minus X LayoutGrid List SkipBack SkipForward Play Pause Maximize Minimize Volume2 VolumeX RectangleHorizontal RectangleVertical Square Scissors CopyPlus Trash2 SlidersHorizontal ScanLine EyeOff FilePlus2 Check ScanFace AudioLines Focus Clapperboard Camera HardDrive FileUp TriangleAlert'.split(' ')){
const a=icons[n]
out[n]=(typeof a[0]==='string'?a[2]:a).map(([tag,props])=>'<'+tag+' '+Object.entries(props).filter(([k])=>k!=='key').map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('')
}
require('fs').writeFileSync('dist/icons.js','window.IC='+JSON.stringify(out))
