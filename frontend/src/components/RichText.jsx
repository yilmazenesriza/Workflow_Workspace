import { forwardRef, memo, useEffect, useRef, useState } from 'react'
import { useDialog } from '../dialog'

const EditorSurface = memo(function EditorSurface({ editorRef, onInput, onPaste, onBlur }) {
  return (
    <div
      ref={editorRef}
      className="rte-body"
      contentEditable
      role="textbox"
      aria-multiline="true"
      spellCheck="true"
      suppressContentEditableWarning
      onInput={onInput}
      onPaste={onPaste}
      onBlur={onBlur}
    />
  )
})

// Require a real tag end (`>`, `/`, or space before attrs). A lone `\b` false-positives on
// plain-text placeholders like `<iç_port>` because `ç` is not an ASCII word char.
const TAG = /<\/?(?:p|div|br|strong|b|em|i|u|s|strike|del|code|pre|span|ul|ol|li|h2|h3|a|blockquote|font)(?:\s|\/|>)/i
const ALLOWED = new Set(['P', 'DIV', 'BR', 'STRONG', 'B', 'EM', 'I', 'U', 'S', 'STRIKE', 'DEL', 'CODE', 'PRE', 'SPAN', 'UL', 'OL', 'LI', 'H2', 'H3', 'A', 'BLOCKQUOTE'])
const DROP = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'LINK', 'META', 'FORM', 'INPUT', 'BUTTON', 'TEXTAREA', 'SELECT'])
const BLOCK = new Set(['P', 'DIV', 'H2', 'H3', 'UL', 'OL', 'PRE', 'BLOCKQUOTE'])

function escapeText(text) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

const FONT_SIZES = [
  { label: 'Boyut', value: '' },
  { label: '12', value: '12px' },
  { label: '14', value: '14px' },
  { label: '16', value: '16px' },
  { label: '18', value: '18px' },
  { label: '20', value: '20px' },
  { label: '24', value: '24px' },
  { label: '28', value: '28px' },
  { label: '32', value: '32px' }
]

const FONT_SIZE_STEPS = {
  '1': '10px',
  '2': '12px',
  '3': '14px',
  '4': '16px',
  '5': '20px',
  '6': '24px',
  '7': '32px'
}

function safeColor(value) {
  if (!value) return ''
  const color = value.trim()
  if (/^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(color)) return color
  if (/^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(?:,\s*(?:0|1|0?\.\d+)\s*)?\)$/i.test(color)) return color
  if (/^[a-z]{3,20}$/i.test(color)) return color
  return ''
}

function safeFontSize(value) {
  if (!value) return ''
  const size = value.trim().toLowerCase()
  if (/^\d+(\.\d+)?(px|em|rem)$/.test(size)) return size
  return FONT_SIZE_STEPS[size] || ''
}

function scrub(element) {
  if (element.tagName === 'A') {
    const href = (element.getAttribute('href') || '').trim()
    ;[...element.attributes].forEach((attr) => element.removeAttribute(attr.name))
    if (/^(https?:|mailto:)/i.test(href)) {
      element.setAttribute('href', href)
      element.setAttribute('rel', 'noreferrer noopener')
      element.setAttribute('target', '_blank')
    }
    return
  }
  if (element.tagName === 'SPAN') {
    const color = safeColor(element.style.color)
    const background = safeColor(element.style.backgroundColor)
    const fontSize = safeFontSize(element.style.fontSize)
    const weight = element.style.fontWeight
    const fontStyle = element.style.fontStyle
    const decoration = `${element.style.textDecorationLine} ${element.style.textDecoration}`
    ;[...element.attributes].forEach((attr) => element.removeAttribute(attr.name))
    if (color) element.style.color = color
    if (background) element.style.backgroundColor = background
    if (fontSize) element.style.fontSize = fontSize
    if (weight === 'bold' || weight === '700') element.style.fontWeight = 'bold'
    if (fontStyle === 'italic') element.style.fontStyle = 'italic'
    const lines = []
    if (decoration.includes('underline')) lines.push('underline')
    if (decoration.includes('line-through')) lines.push('line-through')
    if (lines.length) element.style.textDecoration = lines.join(' ')
    if (!element.getAttribute('style')) element.replaceWith(...element.childNodes)
    return
  }
  ;[...element.attributes].forEach((attr) => element.removeAttribute(attr.name))
}

function sanitizeNode(node) {
  ;[...node.childNodes].forEach((child) => {
    if (child.nodeType === Node.TEXT_NODE) return
    if (child.nodeType !== Node.ELEMENT_NODE) {
      child.remove()
      return
    }
    if (DROP.has(child.tagName)) {
      child.remove()
      return
    }
    if (child.tagName === 'FONT') {
      const span = node.ownerDocument.createElement('span')
      const color = safeColor(child.getAttribute('color') || child.style.color)
      const fontSize = safeFontSize(child.style.fontSize) || FONT_SIZE_STEPS[child.getAttribute('size') || ''] || ''
      if (color) span.style.color = color
      if (fontSize) span.style.fontSize = fontSize
      span.append(...child.childNodes)
      child.replaceWith(span)
      sanitizeNode(span)
      scrub(span)
      return
    }
    sanitizeNode(child)
    if (!ALLOWED.has(child.tagName)) {
      child.replaceWith(...child.childNodes)
      return
    }
    scrub(child)
  })
}

function isEmptyBlock(node) {
  if (node.nodeType !== Node.ELEMENT_NODE) return false
  if (!['P', 'DIV'].includes(node.tagName)) return false
  if (node.querySelector('img, pre, ul, ol, blockquote, table')) return false
  const text = (node.textContent || '').replace(/\u00a0/g, ' ').trim()
  return !text
}

function isInlineChild(node) {
  if (node.nodeType === Node.TEXT_NODE) return true
  if (node.nodeType !== Node.ELEMENT_NODE) return false
  return !BLOCK.has(node.tagName) && node.tagName !== 'LI'
}

function isMergeableBlock(node) {
  return node?.nodeType === Node.ELEMENT_NODE && (node.tagName === 'P' || node.tagName === 'DIV')
}

/**
 * contentEditable + insertNode often splits a <p> and leaves orphan inline nodes
 * (<code>, <strong>, text) between the pieces. Merge those runs back into the
 * surrounding paragraph and drop edge / repeated empty paragraphs.
 */
function normalizeStructure(root) {
  let guard = 0
  while (guard < 500) {
    guard += 1
    const start = [...root.childNodes].find((node) => node.parentNode === root && isInlineChild(node))
    if (!start) break

    const run = []
    for (let node = start; node && isInlineChild(node); node = node.nextSibling) run.push(node)
    const meaningful = run.some((node) => (
      node.nodeType !== Node.TEXT_NODE || node.textContent.replace(/\u00a0/g, ' ').trim()
    ))
    if (!meaningful) {
      run.forEach((node) => node.remove())
      continue
    }

    const prev = run[0].previousSibling
    const next = run[run.length - 1].nextSibling
    if (isMergeableBlock(prev)) {
      run.forEach((node) => prev.appendChild(node))
      if (isMergeableBlock(next) && prev.tagName === next.tagName) {
        while (next.firstChild) prev.appendChild(next.firstChild)
        next.remove()
      }
    } else if (isMergeableBlock(next)) {
      const first = next.firstChild
      run.forEach((node) => next.insertBefore(node, first))
    } else {
      const paragraph = root.ownerDocument.createElement('p')
      run[0].before(paragraph)
      run.forEach((node) => paragraph.appendChild(node))
    }
  }

  // contentEditable often wraps lines in nested <div>s; unwrap empty shells and
  // turn leaf divs into paragraphs so the read view matches the editor.
  for (let unwrap = 0; unwrap < 200; unwrap += 1) {
    const shell = [...root.querySelectorAll('div')].find((div) => {
      if (div.querySelector('pre, ul, ol, blockquote, h2, h3')) return false
      const kids = [...div.childNodes].filter((node) => !(
        node.nodeType === Node.TEXT_NODE && !node.textContent.replace(/\u00a0/g, ' ').trim()
      ))
      return kids.length === 1 && kids[0].nodeType === Node.ELEMENT_NODE && kids[0].tagName === 'DIV'
    })
    if (!shell) break
    shell.replaceWith(...shell.childNodes)
  }
  ;[...root.querySelectorAll('div')].forEach((div) => {
    if (div.querySelector('pre, ul, ol, blockquote, div, h2, h3')) return
    if (isEmptyBlock(div)) {
      div.remove()
      return
    }
    const paragraph = root.ownerDocument.createElement('p')
    paragraph.append(...div.childNodes)
    div.replaceWith(paragraph)
  })

  ;[...root.children].forEach((child) => {
    if (isEmptyBlock(child)) child.remove()
  })
  if (!root.childNodes.length) {
    const paragraph = root.ownerDocument.createElement('p')
    paragraph.appendChild(root.ownerDocument.createElement('br'))
    root.appendChild(paragraph)
  }
}

export function sanitizeHtml(html) {
  if (!html) return ''
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html')
  const root = doc.body.firstElementChild
  if (!root) return ''
  sanitizeNode(root)
  root.querySelectorAll('span').forEach((span) => {
    if (!span.textContent && !span.querySelector('br')) span.remove()
  })
  normalizeStructure(root)
  return root.innerHTML
}

export function plainToHtml(text) {
  if (!text) return ''
  return text.replace(/\r\n/g, '\n').split(/\n{2,}/).map((part) => {
    const body = escapeText(part).replace(/\n/g, '<br>')
    return `<p>${body || '<br>'}</p>`
  }).join('')
}

export function toEditorHtml(value) {
  if (!value) return ''
  if (TAG.test(value)) return sanitizeHtml(value)
  return plainToHtml(value)
}

export function plainText(value) {
  if (!value) return ''
  if (!TAG.test(value)) return value
  const doc = new DOMParser().parseFromString(sanitizeHtml(value), 'text/html')
  return doc.body.textContent || ''
}

function commandState(command) {
  try {
    return document.queryCommandState(command)
  } catch {
    return false
  }
}

export function RichEditor({ value, onChange, placeholder = 'Notunu buraya yaz' }) {
  const { prompt } = useDialog()
  const editorRef = useRef(null)
  const savedRange = useRef(null)
  const emitted = useRef(null)
  const handlers = useRef({})
  const surfaceHandlers = useRef(null)
  if (!surfaceHandlers.current) {
    surfaceHandlers.current = {
      onInput: (event) => handlers.current.input(event),
      onPaste: (event) => handlers.current.paste(event),
      onBlur: (event) => handlers.current.blur(event)
    }
  }
  const [marks, setMarks] = useState({ bold: false, italic: false, underline: false, strike: false })
  const empty = !plainText(value).trim()

  useEffect(() => {
    const editor = editorRef.current
    if (!editor || emitted.current === value) return
    const html = toEditorHtml(value)
    emitted.current = html
    if (editor.innerHTML !== html) editor.innerHTML = html
  }, [value])

  useEffect(() => {
    const onSelection = () => {
      const editor = editorRef.current
      const selection = window.getSelection()
      if (!editor || !selection?.rangeCount) return
      const range = selection.getRangeAt(0)
      if (!editor.contains(range.commonAncestorContainer)) return
      savedRange.current = range.cloneRange()
      setMarks({
        bold: commandState('bold'),
        italic: commandState('italic'),
        underline: commandState('underline'),
        strike: commandState('strikeThrough')
      })
    }
    document.addEventListener('selectionchange', onSelection)
    return () => document.removeEventListener('selectionchange', onSelection)
  }, [])

  function emit(html = editorRef.current?.innerHTML || '') {
    emitted.current = html
    onChange(html)
  }

  function restoreSelection() {
    const editor = editorRef.current
    if (!editor) return false
    const range = savedRange.current?.cloneRange()
    editor.focus()
    try { document.execCommand('styleWithCSS', false, true) } catch { /* older browsers */ }
    const selection = window.getSelection()
    if (range && editor.contains(range.commonAncestorContainer)) {
      selection.removeAllRanges()
      selection.addRange(range)
      savedRange.current = range
      return true
    }
    const next = document.createRange()
    next.selectNodeContents(editor)
    next.collapse(false)
    selection.removeAllRanges()
    selection.addRange(next)
    savedRange.current = next.cloneRange()
    return true
  }

  function run(command, arg) {
    restoreSelection()
    document.execCommand(command, false, arg)
    emit()
  }

  function highlight(color) {
    restoreSelection()
    const applied = document.execCommand('hiliteColor', false, color)
    if (!applied) document.execCommand('backColor', false, color)
    emit()
  }

  function applyFontSize(size) {
    restoreSelection()
    const selection = window.getSelection()
    if (!selection?.rangeCount) return
    const range = selection.getRangeAt(0)
    const chosen = safeFontSize(size)
    if (!chosen) return
    if (range.collapsed) {
      const span = document.createElement('span')
      span.style.fontSize = chosen
      span.appendChild(document.createTextNode('\u200b'))
      range.insertNode(span)
      const caret = document.createRange()
      caret.selectNodeContents(span)
      caret.collapse(false)
      selection.removeAllRanges()
      selection.addRange(caret)
      savedRange.current = caret.cloneRange()
      emit()
      return
    }
    try {
      const span = document.createElement('span')
      span.style.fontSize = chosen
      range.surroundContents(span)
    } catch {
      const span = document.createElement('span')
      span.style.fontSize = chosen
      span.appendChild(range.extractContents())
      range.insertNode(span)
      commitSanitized()
      return
    }
    emit()
  }

  function wrapCode() {
    restoreSelection()
    const selection = window.getSelection()
    if (!selection?.rangeCount) return
    const range = selection.getRangeAt(0)
    const code = document.createElement('code')
    let needsNormalize = false
    if (range.collapsed) {
      code.textContent = 'kod'
      range.insertNode(code)
    } else {
      try {
        range.surroundContents(code)
      } catch {
        // Partial element selection can split the parent block; normalize afterwards.
        code.appendChild(range.extractContents())
        range.insertNode(code)
        needsNormalize = true
      }
    }
    code.normalize()
    if (needsNormalize) {
      commitSanitized()
      return
    }
    const caret = document.createRange()
    caret.selectNodeContents(code)
    caret.collapse(false)
    selection.removeAllRanges()
    selection.addRange(caret)
    savedRange.current = caret.cloneRange()
    emit()
  }

  function insertCodeBlock() {
    restoreSelection()
    const selection = window.getSelection()
    if (!selection?.rangeCount) return
    const range = selection.getRangeAt(0)
    const holder = document.createElement('div')
    holder.appendChild(range.cloneContents())
    const escaped = escapeText(holder.textContent || '')
    range.deleteContents()
    document.execCommand('insertHTML', false, `<pre><code>${escaped || '<br>'}</code></pre>`)
    commitSanitized()
  }

  async function addLink() {
    restoreSelection()
    const entered = await prompt({
      title: 'Bağlantı ekle',
      message: 'Adresi yaz. Bağlantıyı kaldırmak için alanı boş bırak.',
      fieldLabel: 'Bağlantı adresi',
      defaultValue: 'https://',
      placeholder: 'https://',
      confirmLabel: 'Uygula',
      allowEmpty: true
    })
    if (entered === null) return
    const url = entered.trim()
    if (!url) {
      document.execCommand('unlink')
    } else {
      const href = /^(https?:|mailto:)/i.test(url) ? url : `https://${url}`
      document.execCommand('createLink', false, href)
    }
    emit()
  }

  function onPaste(event) {
    event.preventDefault()
    const html = event.clipboardData.getData('text/html')
    const text = event.clipboardData.getData('text/plain')
    if (html) document.execCommand('insertHTML', false, sanitizeHtml(html))
    else document.execCommand('insertText', false, text)
    emit()
  }

  function commitSanitized() {
    const editor = editorRef.current
    if (!editor) return
    const html = sanitizeHtml(editor.innerHTML)
    if (editor.innerHTML !== html) editor.innerHTML = html
    emit(html)
  }

  handlers.current = {
    input: () => emit(),
    paste: onPaste,
    blur: () => commitSanitized()
  }

  return (
    <div className="rte">
      <div className="rte-bar" onMouseDown={(event) => {
        if (event.target.closest('input, select')) return
        event.preventDefault()
      }}>
        <button type="button" className={marks.bold ? 'rte-btn active' : 'rte-btn'} title="Kalın" onClick={() => run('bold')}><b>B</b></button>
        <button type="button" className={marks.italic ? 'rte-btn active' : 'rte-btn'} title="İtalik" onClick={() => run('italic')}><i>I</i></button>
        <button type="button" className={marks.underline ? 'rte-btn active' : 'rte-btn'} title="Altı çizili" onClick={() => run('underline')}><u>U</u></button>
        <button type="button" className={marks.strike ? 'rte-btn active' : 'rte-btn'} title="Üstü çizili" onClick={() => run('strikeThrough')}><s>S</s></button>
        <label className="rte-color" title="Yazı rengi">
          <span>A</span>
          <input type="color" defaultValue="#1c1916" aria-label="Yazı rengi" onChange={(event) => run('foreColor', event.target.value)} />
        </label>
        <label className="rte-color" title="Vurgu rengi">
          <span className="rte-mark">A</span>
          <input type="color" defaultValue="#ffe4cc" aria-label="Vurgu rengi" onChange={(event) => highlight(event.target.value)} />
        </label>
        <label className="rte-size" title="Yazı boyutu">
          <span className="rte-size-label">A↕</span>
          <select
            aria-label="Yazı boyutu"
            defaultValue=""
            onMouseDown={(event) => event.stopPropagation()}
            onChange={(event) => {
              if (!event.target.value) return
              applyFontSize(event.target.value)
              event.target.value = ''
            }}
          >
            {FONT_SIZES.map((size) => (
              <option key={size.label} value={size.value}>{size.value ? size.label : 'Boyut'}</option>
            ))}
          </select>
        </label>
        <button type="button" className="rte-btn" title="Başlık" onClick={() => run('formatBlock', '<h2>')}>H</button>
        <button type="button" className="rte-btn" title="Normal paragraf" onClick={() => run('formatBlock', '<p>')}>¶</button>
        <button type="button" className="rte-btn" title="Madde listesi" onClick={() => run('insertUnorderedList')}>• Liste</button>
        <button type="button" className="rte-btn" title="Numaralı liste" onClick={() => run('insertOrderedList')}>1. Liste</button>
        <button type="button" className="rte-btn" title="Satır içi kod" onClick={wrapCode}>{'</>'}</button>
        <button type="button" className="rte-btn" title="Kod bloğu" onClick={insertCodeBlock}>Kod</button>
        <button type="button" className="rte-btn" title="Alıntı" onClick={() => run('formatBlock', '<blockquote>')}>Alıntı</button>
        <button type="button" className="rte-btn" title="Bağlantı" onClick={addLink}>Bağlantı</button>
        <button type="button" className="rte-btn" title="Biçimi temizle" onClick={() => { restoreSelection(); document.execCommand('removeFormat'); document.execCommand('unlink'); emit() }}>Temizle</button>
      </div>
      <div className="rte-surface">
        {empty ? <span className="rte-placeholder">{placeholder}</span> : null}
        <EditorSurface editorRef={editorRef} {...surfaceHandlers.current} />
      </div>
    </div>
  )
}

export const RichView = forwardRef(function RichView({ html, className }, ref) {
  const safe = toEditorHtml(html)
  if (!safe) return null
  return <div ref={ref} className={className ? `rich-text ${className}` : 'rich-text'} dangerouslySetInnerHTML={{ __html: safe }} />
})
