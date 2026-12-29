import { useEffect, useRef, useState } from 'react'
import { api, apiBlob } from '../api'
import { Banner, Empty, Field, Modal, PageHeader, Tabs } from '../components/ui'
import { useDialog } from '../dialog'
import { formatWhen, includesText } from '../labels'

const FILE_ACCEPT = 'application/pdf,.pdf,image/jpeg,image/png,image/gif,image/webp,.jpg,.jpeg,.png,.gif,.webp'

function sizeLabel(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

function isImage(doc) {
  return (doc.contentType || '').startsWith('image/')
}

function typeLabel(doc) {
  return isImage(doc) ? 'Resim' : 'PDF'
}

function downloadName(doc) {
  const original = doc.originalFilename || ''
  const dot = original.lastIndexOf('.')
  const extension = dot >= 0 ? original.slice(dot) : (isImage(doc) ? '.jpg' : '.pdf')
  return doc.name.toLowerCase().endsWith(extension.toLowerCase()) ? doc.name : `${doc.name}${extension}`
}

function stripExtension(filename) {
  return filename.replace(/\.(pdf|png|jpe?g|gif|webp)$/i, '')
}

export default function DocumentsPage() {
  const [documents, setDocuments] = useState([])
  const [name, setName] = useState('')
  const [file, setFile] = useState(null)
  const [query, setQuery] = useState('')
  const [error, setError] = useState('')
  const [preview, setPreview] = useState(null)
  const keptUrls = useRef(new Set())
  const [rename, setRename] = useState(null)
  const [panel, setPanel] = useState('results')
  const { confirm } = useDialog()

  async function load() {
    setDocuments(await api('/api/documents'))
  }

  useEffect(() => {
    load().catch((err) => setError(err.message))
  }, [])

  useEffect(() => () => {
    if (preview?.url && !keptUrls.current.has(preview.url)) URL.revokeObjectURL(preview.url)
  }, [preview])

  useEffect(() => () => {
    keptUrls.current.forEach((url) => URL.revokeObjectURL(url))
  }, [])

  const visible = documents.filter((doc) => includesText(query, doc.name, doc.originalFilename))

  async function upload(event) {
    event.preventDefault()
    if (!file) return
    setError('')
    const form = new FormData()
    form.append('name', name || stripExtension(file.name))
    form.append('file', file)
    try {
      await api('/api/documents', { method: 'POST', form })
      setName('')
      setFile(null)
      event.target.reset()
      await load()
      setPanel('results')
    } catch (err) {
      setError(err.message)
    }
  }

  async function openPreview(doc) {
    const blob = await apiBlob(`/api/documents/${doc.id}/file`)
    if (preview?.url) URL.revokeObjectURL(preview.url)
    setPreview({
      name: doc.name,
      url: URL.createObjectURL(blob),
      image: isImage(doc) || (blob.type || '').startsWith('image/')
    })
  }

  function openInNewTab() {
    if (!preview?.url) return
    const tab = window.open(preview.url, '_blank')
    if (!tab) {
      setError('Yeni sekme açılamadı. Tarayıcı açılır pencereleri engelliyor olabilir.')
      return
    }
    keptUrls.current.add(preview.url)
  }

  async function download(doc) {
    const blob = await apiBlob(`/api/documents/${doc.id}/file?download=true`)
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = downloadName(doc)
    link.click()
    URL.revokeObjectURL(url)
  }

  async function replace(doc, nextFile) {
    if (!nextFile) return
    const form = new FormData()
    form.append('file', nextFile)
    try {
      await api(`/api/documents/${doc.id}/file`, { method: 'PUT', form })
      await load()
    } catch (err) {
      setError(err.message)
    }
  }

  async function saveName(event) {
    event.preventDefault()
    await api(`/api/documents/${rename.id}`, { method: 'PUT', body: { name: rename.name } })
    setRename(null)
    await load()
  }

  async function remove(doc) {
    if (!await confirm({
      title: 'Belgeyi sil',
      message: `“${doc.name}” kalıcı olarak silinecek. Bu işlem geri alınamaz.`,
      confirmLabel: 'Sil',
      tone: 'danger'
    })) return
    await api(`/api/documents/${doc.id}`, { method: 'DELETE' })
    await load()
  }

  return (
    <section>
      <PageHeader title="Belgeler" subtitle="CV, sertifika, PDF ve resim dosyaların veritabanında durur." />
      <Banner error={error} />
      <Tabs value={panel} onChange={setPanel} options={[['entry', 'Kayıt'], ['results', 'Sonuçlar']]} />
      {panel === 'entry' ? (
      <form className="card form-grid" onSubmit={upload}>
        <h2>Belge yükle</h2>
        <Field label="Ad"><input value={name} onChange={(event) => setName(event.target.value)} placeholder="Boşsa dosya adı kullanılır" /></Field>
        <Field label="Dosya"><input type="file" accept={FILE_ACCEPT} onChange={(event) => setFile(event.target.files?.[0] || null)} required /></Field>
        <button className="btn primary" type="submit">Yükle</button>
      </form>
      ) : (
      <>
      <input className="search doc-search" placeholder="Belge ara" value={query} onChange={(event) => setQuery(event.target.value)} />
      {visible.length === 0 ? <Empty>Belge yok.</Empty> : (
        <div className="doc-grid">
          {visible.map((doc) => (
            <article key={doc.id} className="doc-card">
              <span className="doc-kind">{typeLabel(doc)}</span>
              <h3 title={doc.name}>{doc.name}</h3>
              <p className="doc-file" title={doc.originalFilename}>{doc.originalFilename}</p>
              <p className="doc-meta">{sizeLabel(doc.sizeBytes)} · {formatWhen(doc.updatedAt)}</p>
              <div className="doc-actions">
                <button className="btn ghost" type="button" onClick={() => openPreview(doc)}>Görüntüle</button>
                <button className="btn ghost" type="button" onClick={() => download(doc)}>İndir</button>
                <button className="btn ghost" type="button" onClick={() => setRename({ id: doc.id, name: doc.name })}>Adlandır</button>
                <label className="btn ghost file-btn">
                  Güncelle
                  <input type="file" accept={FILE_ACCEPT} onChange={(event) => replace(doc, event.target.files?.[0])} />
                </label>
                <button className="btn danger" type="button" onClick={() => remove(doc)}>Sil</button>
              </div>
            </article>
          ))}
        </div>
      )}
      </>
      )}
      {preview ? (
        <Modal title={preview.name} onClose={() => setPreview(null)}>
          <div className="actions">
            <button className="btn ghost" type="button" onClick={openInNewTab}>Yeni sekmede aç</button>
          </div>
          {preview.image
            ? <img className="image-frame" alt={preview.name} src={preview.url} />
            : <iframe className="pdf-frame" title={preview.name} src={preview.url} />}
        </Modal>
      ) : null}
      {rename ? (
        <Modal title="Belgeyi adlandır" onClose={() => setRename(null)}>
          <form className="stack" onSubmit={saveName}>
            <Field label="Yeni ad"><input value={rename.name} onChange={(event) => setRename({ ...rename, name: event.target.value })} required /></Field>
            <button className="btn primary" type="submit">Kaydet</button>
          </form>
        </Modal>
      ) : null}
    </section>
  )
}
