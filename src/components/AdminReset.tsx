import { useEffect, useRef, useState } from 'react'
import { backend } from '../data/backend'
import { PixelButton } from './ui'

/** hold this long on the coin counter to open the admin window */
export const ADMIN_HOLD_MS = 5000

/**
 * Hidden shortcut: press and hold (ms) on an element to fire `onHold`.
 * Returns the pointer handlers to spread on it. Moving off / lifting the finger cancels.
 */
export function useLongPress(onHold: () => void, ms = ADMIN_HOLD_MS) {
  const timer = useRef(0)
  const cancel = () => window.clearTimeout(timer.current)
  useEffect(() => cancel, [])
  return {
    onPointerDown: () => {
      cancel()
      timer.current = window.setTimeout(onHold, ms)
    },
    onPointerUp: cancel,
    onPointerLeave: cancel,
    onPointerCancel: cancel,
    // no long-press menu / text selection on phones while holding
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  }
}

/** admin window: enter the code, then every kid is reset to 100 on every gauge */
export default function AdminReset({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [code, setCode] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) {
      setCode('')
      setMsg(null)
      d.showModal()
    }
    if (!open && d.open) d.close()
  }, [open])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    const res = await backend.resetAll(code.trim())
    setBusy(false)
    if (res.ok) {
      setMsg({ ok: true, text: '✅️✅️✅️✅️✅️✅️✅️' })
      setCode('')
    } else setMsg({ ok: false, text: res.reason })
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby="admin-title"
      onClose={onClose}
      onCancel={onClose}
      className="retro-box m-auto w-[calc(100%-2rem)] max-w-xs bg-paper p-0 text-ink backdrop:bg-[#4a3530]/75"
    >
      <form onSubmit={submit} className="flex flex-col gap-3 p-5">
        <h2 id="admin-title" className="text-center text-lg font-bold">
          ADMIN
        </h2>
        <p className="text-center text-xs opacity-70">นั่นแน่ เข้ามาได้ไงเนี่ย (˵ ¬ᴗ¬˵)</p>
        <input
          type="password"
          value={code}
          onChange={(e) => {
            setCode(e.target.value)
            setMsg(null)
          }}
          aria-label="รหัสแอดมิน"
          placeholder="password"
          autoComplete="off"
          autoFocus
          className="border-2 border-ink bg-white px-3 py-2 text-base outline-none focus:border-[#d9607e]"
        />
        {msg && (
          <p role="status" className={`text-center text-sm font-semibold ${msg.ok ? 'text-pine' : 'text-[#d9607e]'}`}>
            {msg.text}
          </p>
        )}
        <div className="flex gap-2">
          <PixelButton onClick={onClose} className="flex-1">
            Close
          </PixelButton>
          <button type="submit" disabled={busy || !code.trim()} className="px-frame-flat flex-1 cursor-pointer bg-ink px-3 py-2 font-bold text-white disabled:cursor-default disabled:opacity-50">
            Submit
          </button>
        </div>
      </form>
    </dialog>
  )
}
