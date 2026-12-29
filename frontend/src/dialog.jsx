import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react'

const DialogContext = createContext(null)

function normalize(input, fallbackTitle) {
  return typeof input === 'string' ? { title: fallbackTitle, message: input } : (input || { title: fallbackTitle, message: '' })
}

export function DialogProvider({ children }) {
  const [dialog, setDialog] = useState(null)
  const resolver = useRef(null)

  const finish = useCallback((result) => {
    const resolve = resolver.current
    resolver.current = null
    setDialog(null)
    resolve?.(result)
  }, [])

  const open = useCallback((next) => new Promise((resolve) => {
    resolver.current?.(next.kind === 'prompt' ? null : false)
    resolver.current = resolve
    setDialog(next)
  }), [])

  const confirm = useCallback((input) => open({
    kind: 'confirm',
    tone: 'default',
    confirmLabel: 'Tamam',
    cancelLabel: 'İptal',
    ...normalize(input, 'Onay')
  }), [open])

  const prompt = useCallback((input) => open({
    kind: 'prompt',
    confirmLabel: 'Kaydet',
    cancelLabel: 'İptal',
    defaultValue: '',
    placeholder: '',
    allowEmpty: false,
    ...normalize(input, 'Giriş')
  }), [open])

  const alert = useCallback((input) => open({
    kind: 'alert',
    confirmLabel: 'Tamam',
    ...normalize(input, 'Bilgi')
  }), [open])

  return (
    <DialogContext.Provider value={{ confirm, prompt, alert }}>
      {children}
      {dialog ? <Dialog dialog={dialog} onFinish={finish} /> : null}
    </DialogContext.Provider>
  )
}

export function useDialog() {
  const value = useContext(DialogContext)
  if (!value) throw new Error('useDialog DialogProvider içinde kullanılmalı.')
  return value
}

function Dialog({ dialog, onFinish }) {
  const titleId = useId()
  const messageId = useId()
  const fieldId = useId()
  const panelRef = useRef(null)
  const inputRef = useRef(null)
  const cancelRef = useRef(null)
  const confirmRef = useRef(null)
  const previousFocus = useRef(null)
  const [value, setValue] = useState(dialog.defaultValue || '')
  const danger = dialog.tone === 'danger'
  const prompt = dialog.kind === 'prompt'
  const alert = dialog.kind === 'alert'

  useEffect(() => {
    previousFocus.current = document.activeElement
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const frame = requestAnimationFrame(() => {
      if (prompt) inputRef.current?.focus()
      else if (danger) cancelRef.current?.focus()
      else confirmRef.current?.focus()
    })
    return () => {
      cancelAnimationFrame(frame)
      document.body.style.overflow = previousOverflow
      if (previousFocus.current instanceof HTMLElement) previousFocus.current.focus()
    }
  }, [danger, prompt])

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onFinish(prompt ? null : false)
        return
      }
      if (event.key !== 'Tab' || !panelRef.current) return
      const focusable = [...panelRef.current.querySelectorAll('button, input, textarea, select, [href]')].filter((node) => !node.disabled)
      if (focusable.length === 0) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [prompt, onFinish])

  function submit(event) {
    event?.preventDefault()
    if (prompt) {
      const next = value.trim()
      if (!next && !dialog.allowEmpty) return
      onFinish(next)
      return
    }
    onFinish(true)
  }

  function cancel() {
    onFinish(prompt ? null : false)
  }

  return (
    <div className="dialog-back" onClick={cancel}>
      <div
        ref={panelRef}
        className={danger ? 'dialog danger' : 'dialog'}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={dialog.message ? messageId : undefined}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="dialog-mark" aria-hidden="true">{danger ? '!' : prompt ? '✎' : '?'}</div>
        <div className="dialog-copy">
          <h2 id={titleId}>{dialog.title}</h2>
          {dialog.message ? <p id={messageId}>{dialog.message}</p> : null}
        </div>
        {prompt ? (
          <form className="dialog-form" onSubmit={submit}>
            <label className="field" htmlFor={fieldId}>
              <span>{dialog.fieldLabel || 'Değer'}</span>
              <input
                id={fieldId}
                ref={inputRef}
                value={value}
                placeholder={dialog.placeholder}
                onChange={(event) => setValue(event.target.value)}
                required={!dialog.allowEmpty}
              />
            </label>
            <div className="dialog-actions">
              <button className="btn ghost" type="button" onClick={cancel}>{dialog.cancelLabel}</button>
              <button className="btn primary" type="submit">{dialog.confirmLabel}</button>
            </div>
          </form>
        ) : (
          <div className="dialog-actions">
            {alert ? null : <button ref={cancelRef} className="btn ghost" type="button" onClick={cancel}>{dialog.cancelLabel}</button>}
            <button ref={confirmRef} className={danger ? 'btn danger-solid' : 'btn primary'} type="button" onClick={submit}>{dialog.confirmLabel}</button>
          </div>
        )}
      </div>
    </div>
  )
}
