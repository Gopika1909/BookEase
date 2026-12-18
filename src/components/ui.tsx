import { useEffect, useRef, type ReactNode } from 'react'
import { ArrowLeft, TriangleAlert } from 'lucide-react'

export function Overlay({
  children,
  onClose,
  soft,
  titleId = 'dialog-title',
}: {
  children: ReactNode
  onClose: () => void
  soft: boolean
  titleId?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    dialog.focus()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className={soft ? 'soft' : ''}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      {children}
    </dialog>
  )
}

export function Back({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="back" aria-label="Go back" onClick={onClick}>
      <ArrowLeft size={16} />
    </button>
  )
}

export function ErrorText({ children }: { children: ReactNode }) {
  return (
    <div role="alert" className="error">
      <TriangleAlert size={14} />
      {children}
    </div>
  )
}

