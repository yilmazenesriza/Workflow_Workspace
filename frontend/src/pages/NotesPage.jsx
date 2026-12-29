import { useEffect, useMemo, useState } from 'react'
import { api } from '../api'
import { RichEditor, plainText, sanitizeHtml, toEditorHtml } from '../components/RichText'
import { Banner, Empty, ExpandableText, Field, PageHeader, Tabs } from '../components/ui'
import { useDialog } from '../dialog'
import { formatWhen, includesText } from '../labels'

const PAGE_SIZE = 10

export default function NotesPage() {
  const [skills, setSkills] = useState([])
  const [notes, setNotes] = useState([])
  const [selectedId, setSelectedId] = useState(null)
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [skillId, setSkillId] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(0)
  const [error, setError] = useState('')
  const [panel, setPanel] = useState('results')
  const [filterId, setFilterId] = useState(null)
  const { confirm } = useDialog()

  async function load() {
    const [skillData, noteData] = await Promise.all([api('/api/skills'), api('/api/notes')])
    setSkills(skillData)
    setNotes(noteData)
  }

  useEffect(() => {
    load().catch((err) => setError(err.message))
  }, [])

  const selected = notes.find((note) => note.id === selectedId) || null
  const matched = useMemo(
    () => notes.filter((note) => {
      const matchesSkill = filterId == null
        || (filterId === 'unlinked' ? note.skillId == null : note.skillId === filterId)
      return matchesSkill && includesText(query, note.title, plainText(note.content), note.skillName)
    }),
    [notes, query, filterId]
  )
  const pageCount = Math.max(1, Math.ceil(matched.length / PAGE_SIZE))
  const current = Math.min(page, pageCount - 1)
  const visible = matched.slice(current * PAGE_SIZE, current * PAGE_SIZE + PAGE_SIZE)

  useEffect(() => {
    setPage(0)
  }, [query, filterId])

  useEffect(() => {
    if (page > pageCount - 1) setPage(pageCount - 1)
  }, [page, pageCount])

  function resetForm() {
    setSelectedId(null)
    setTitle('')
    setContent('')
    setSkillId('')
  }

  function openNew() {
    resetForm()
    setSkillId(typeof filterId === 'number' ? String(filterId) : '')
    setPanel('entry')
  }

  function openNote(note) {
    setSelectedId(note.id)
    setTitle(note.title)
    setContent(note.content || '')
    setSkillId(note.skillId || '')
    setPanel('entry')
  }

  async function save(event) {
    event.preventDefault()
    setError('')
    const stored = plainText(content).trim() ? sanitizeHtml(toEditorHtml(content)) : ''
    const body = { title, content: stored, skillId: skillId ? Number(skillId) : null }
    try {
      if (selected) {
        await api(`/api/notes/${selected.id}`, { method: 'PUT', body })
      } else {
        await api('/api/notes', { method: 'POST', body })
      }
      resetForm()
      await load()
      setPanel('results')
    } catch (err) {
      setError(err.message)
    }
  }

  function cancel() {
    resetForm()
    setError('')
    setPanel('results')
  }

  async function remove() {
    if (!selected || !await confirm({
      title: 'Notu sil',
      message: `“${selected.title}” kalıcı olarak silinecek. Bu işlem geri alınamaz.`,
      confirmLabel: 'Sil',
      tone: 'danger'
    })) return
    await api(`/api/notes/${selected.id}`, { method: 'DELETE' })
    resetForm()
    await load()
    setPanel('results')
  }

  return (
    <section>
      <PageHeader title="Notlar" subtitle="Notlarını becerilere bağla veya bağsız bırak." />
      <Banner error={error} />
      <Tabs value={panel} onChange={setPanel} options={[['entry', 'Kayıt'], ['results', 'Sonuçlar']]} />
      {panel === 'entry' ? (
        <form className="card stack" onSubmit={save}>
          <Field label="Başlık"><input value={title} onChange={(event) => setTitle(event.target.value)} required /></Field>
          <Field label="Beceri">
            <select value={skillId} onChange={(event) => setSkillId(event.target.value)}>
              <option value="">Bağsız</option>
              {skills.map((skill) => <option key={skill.id} value={skill.id}>{skill.name}</option>)}
            </select>
          </Field>
          <div className="field">
            <span>İçerik</span>
            <RichEditor value={content} onChange={setContent} />
          </div>
          <div className="actions">
            <button className="btn primary" type="submit">{selected ? 'Güncelle' : 'Ekle'}</button>
            {selected ? <button className="btn danger" type="button" onClick={remove}>Sil</button> : null}
            <button className="btn ghost" type="button" onClick={cancel}>Vazgeç</button>
          </div>
        </form>
      ) : (
        <div className="stack">
          <div className="row-between">
            <input className="search" placeholder="Not ara" value={query} onChange={(event) => setQuery(event.target.value)} />
            <button className="btn ghost" type="button" onClick={openNew}>Yeni not</button>
          </div>
          <div className="chips">
            <button type="button" className={filterId == null ? 'chip active' : 'chip'} onClick={() => setFilterId(null)}>Tümü</button>
            <button type="button" className={filterId === 'unlinked' ? 'chip active' : 'chip'} onClick={() => setFilterId('unlinked')}>Bağsız</button>
            {skills.map((skill) => (
              <button key={skill.id} type="button" className={filterId === skill.id ? 'chip active' : 'chip'} onClick={() => setFilterId(skill.id)}>{skill.name}</button>
            ))}
          </div>
          {matched.length === 0 ? <Empty>Bu görünümde not yok.</Empty> : (
            <>
              {visible.map((note) => (
                <article key={note.id} className="record">
                  <div className="record-body">
                    <strong>{note.title}</strong>
                    <div className="meta">
                      <span>{note.skillName || 'Bağsız'}</span>
                      <span>{formatWhen(note.updatedAt)}</span>
                    </div>
                    <ExpandableText text={note.content} rich />
                  </div>
                  <button className="btn ghost" type="button" onClick={() => openNote(note)}>Düzenle</button>
                </article>
              ))}
              {matched.length > PAGE_SIZE ? (
                <nav className="pager notes-pager" aria-label="Not sayfaları">
                  {Array.from({ length: pageCount }, (_, index) => (
                    <button
                      key={index}
                      type="button"
                      className={index === current ? 'page-btn active' : 'page-btn'}
                      aria-current={index === current ? 'page' : undefined}
                      onClick={() => setPage(index)}
                    >
                      {index + 1}
                    </button>
                  ))}
                </nav>
              ) : null}
            </>
          )}
        </div>
      )}
    </section>
  )
}
