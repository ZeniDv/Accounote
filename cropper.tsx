import { useEffect, useRef, useState } from 'react'
import { toast } from './toast'
import { alt, btn } from './ui'

/** Trim the four edges, then keep the result. No libraries. */
export function Cropper({ file, done, cancel }: { file: Blob; done: (b: Blob) => void; cancel: () => void }) {
  const [url, setUrl] = useState('')
  const [cut, setCut] = useState({ left: 0, top: 0, right: 0, bottom: 0 })
  const img = useRef<HTMLImageElement>(null)
  useEffect(() => { const u = URL.createObjectURL(file); setUrl(u); setCut({ left: 0, top: 0, right: 0, bottom: 0 }); return () => URL.revokeObjectURL(u) }, [file])
  const use = () => {
    const el = img.current!, w = el.naturalWidth, h = el.naturalHeight
    const sw = Math.round(w * (100 - cut.left - cut.right) / 100), sh = Math.round(h * (100 - cut.top - cut.bottom) / 100)
    const canvas = Object.assign(document.createElement('canvas'), { width: sw, height: sh })
    canvas.getContext('2d')!.drawImage(el, Math.round(w * cut.left / 100), Math.round(h * cut.top / 100), sw, sh, 0, 0, sw, sh)
    canvas.toBlob(b => b ? done(b) : toast('This image could not be cropped.', 'error'), 'image/jpeg', 0.92)
  }
  return <div role="dialog" aria-label="Crop image" className="fixed inset-0 z-40 space-y-2 overflow-y-auto bg-bg p-4">
    <div className="relative mx-auto w-fit overflow-hidden">
      {url && <img ref={img} src={url} alt="To crop" className="max-h-[55vh] max-w-full" onError={() => { toast('That image type cannot be opened.', 'error'); cancel() }} />}
      <div className="pointer-events-none absolute border-2 border-indigo-400 shadow-[0_0_0_999px_rgba(0,0,0,0.6)]" style={{ left: `${cut.left}%`, top: `${cut.top}%`, right: `${cut.right}%`, bottom: `${cut.bottom}%` }} />
    </div>
    {(['left', 'right', 'top', 'bottom'] as const).map(k => <label key={k} className="flex items-center gap-3 text-sm capitalize"><span className="w-16">{k}</span>
      <input type="range" min={0} max={45} className="flex-1" value={cut[k]} onChange={e => setCut({ ...cut, [k]: Number(e.target.value) })} /></label>)}
    <div className="flex gap-2"><button className={btn + ' flex-1'} onClick={use}>Use image</button><button className={alt} onClick={cancel}>Cancel</button></div>
  </div>
}
/** Camera and upload buttons; each picked image goes through the cropper. */
export function ImagePicker({ add }: { add: (b: Blob) => void }) {
  const [queue, setQueue] = useState<File[]>([])
  const input = (label: string, camera: boolean) => <label className={alt + ' flex-1 cursor-pointer py-3 text-center font-semibold'}>{label}
    <input type="file" accept="image/*" capture={camera ? 'environment' : undefined} multiple={!camera} className="sr-only" onChange={e => { setQueue([...queue, ...(Array.from(e.target.files ?? []) as File[])]); e.target.value = '' }} /></label>
  return <div className="flex gap-2">{input('📷 Take photo', true)}{input('🖼 Upload image', false)}
    {queue[0] && <Cropper file={queue[0]} done={b => { add(b); setQueue(queue.slice(1)) }} cancel={() => setQueue(queue.slice(1))} />}</div>
}
