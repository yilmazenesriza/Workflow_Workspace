import { useEffect, useState } from 'react'
import { api } from '../api'
import { Banner, Empty, Field, Modal, PageHeader, Progress, Tabs } from '../components/ui'
import { useDialog } from '../dialog'
import { includesText } from '../labels'

const emptySkill = { name: '', category: '', level: 40, notes: '' }

export default function SkillsPage() {
  const [skills, setSkills] = useState([])
  const [selectedId, setSelectedId] = useState(null)
  const [skillForm, setSkillForm] = useState(emptySkill)
  const [query, setQuery] = useState('')
  const [error, setError] = useState('')
  const [panel, setPanel] = useState('results')
  const [noteSkill, setNoteSkill] = useState(null)
  const { confirm } = useDialog()

  async function load() {
    setSkills(await api('/api/skills'))
  }

  useEffect(() => {
    load().catch((err) => setError(err.message))
  }, [])

  const selected = skills.find((skill) => skill.id === selectedId) || null
  const visibleSkills = skills.filter((skill) => includesText(query, skill.name, skill.category, skill.notes))

  function openNew() {
    setSelectedId(null)
    setSkillForm(emptySkill)
    setPanel('entry')
  }

  function editSkill(skill) {
    setSelectedId(skill.id)
    setSkillForm({ name: skill.name, category: skill.category || '', level: skill.level, notes: skill.notes || '' })
    setPanel('entry')
  }

  async function saveSkill(event) {
    event.preventDefault()
    setError('')
    const body = { ...skillForm, level: Number(skillForm.level), category: skillForm.category || null, notes: skillForm.notes || null }
    try {
      if (selected) await api(`/api/skills/${selected.id}`, { method: 'PUT', body })
      else await api('/api/skills', { method: 'POST', body })
      setSelectedId(null)
      setSkillForm(emptySkill)
      await load()
      setPanel('results')
    } catch (err) {
      setError(err.message)
    }
  }

  async function removeSkill() {
    if (!selected || !await confirm({
      title: 'Beceriyi sil',
      message: `“${selected.name}” silinecek. Bağlı dersler ve notlar durur.`,
      confirmLabel: 'Sil',
      tone: 'danger'
    })) return
    await api(`/api/skills/${selected.id}`, { method: 'DELETE' })
    setSelectedId(null)
    setSkillForm(emptySkill)
    await load()
    setPanel('results')
  }

  return (
    <section>
      <PageHeader title="Beceriler" subtitle="Unuttuğun konuları ve seviyeni burada tut." />
      <Banner error={error} />
      <Tabs value={panel} onChange={setPanel} options={[['entry', 'Kayıt'], ['results', 'Sonuçlar']]} />
      {panel === 'entry' ? (
        <form className="card form-grid" onSubmit={saveSkill}>
          <h2>{selected ? 'Beceriyi güncelle' : 'Beceri ekle'}</h2>
          <Field label="Ad"><input value={skillForm.name} onChange={(event) => setSkillForm({ ...skillForm, name: event.target.value })} required /></Field>
          <Field label="Kategori"><input value={skillForm.category} onChange={(event) => setSkillForm({ ...skillForm, category: event.target.value })} placeholder="Backend, SQL..." /></Field>
          <Field label={`Seviye %${skillForm.level}`}>
            <input type="range" min="0" max="100" value={skillForm.level} onChange={(event) => setSkillForm({ ...skillForm, level: Number(event.target.value) })} />
          </Field>
          <Field label="Notlar"><textarea rows="4" value={skillForm.notes} onChange={(event) => setSkillForm({ ...skillForm, notes: event.target.value })} /></Field>
          <div className="actions">
            <button className="btn primary" type="submit">{selected ? 'Kaydet' : 'Ekle'}</button>
            {selected ? <button className="btn danger" type="button" onClick={removeSkill}>Sil</button> : null}
            <button className="btn ghost" type="button" onClick={() => { setSelectedId(null); setSkillForm(emptySkill); setPanel('results') }}>Vazgeç</button>
          </div>
        </form>
      ) : (
        <div className="stack">
          <div className="row-between">
            <input className="search" placeholder="Beceri ara" value={query} onChange={(event) => setQuery(event.target.value)} />
            <button className="btn ghost" type="button" onClick={openNew}>Yeni beceri</button>
          </div>
          {visibleSkills.length === 0 ? <Empty>Henüz beceri yok.</Empty> : visibleSkills.map((skill) => (
            <article key={skill.id} className="record">
              <div className="record-body">
                <strong>{skill.name}</strong>
                <div className="meta">
                  <span>{skill.category || 'Kategori yok'}</span>
                  <span>%{skill.level}</span>
                  {skill.notes?.trim() ? (
                    <button
                      className="note-mark"
                      type="button"
                      aria-label={`${skill.name} notunu göster`}
                      onClick={() => setNoteSkill(skill)}
                    >
                      <NoteIcon />
                    </button>
                  ) : null}
                </div>
                <Progress value={skill.level} />
              </div>
              <button className="btn ghost" type="button" onClick={() => editSkill(skill)}>Düzenle</button>
            </article>
          ))}
        </div>
      )}
      {noteSkill ? (
        <Modal title={`${noteSkill.name} notu`} compact onClose={() => setNoteSkill(null)}>
          <p className="note-popup">{noteSkill.notes}</p>
        </Modal>
      ) : null}
    </section>
  )
}

function NoteIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M6.5 3.5h8.2l4.8 4.8v12.2a1.5 1.5 0 0 1-1.5 1.5H6.5A1.5 1.5 0 0 1 5 20.5V5a1.5 1.5 0 0 1 1.5-1.5Zm7.4 1.6v3.7h3.7l-3.7-3.7ZM8 12.2h8v1.4H8v-1.4Zm0 3.2h6.2v1.4H8v-1.4Z"
      />
    </svg>
  )
}
