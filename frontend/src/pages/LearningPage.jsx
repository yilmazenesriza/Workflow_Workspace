import { useEffect, useMemo, useState } from 'react'
import { api } from '../api'
import { Banner, Empty, Field, PageHeader, Progress, Tabs } from '../components/ui'
import { useDialog } from '../dialog'
import { includesText, learningStatus } from '../labels'

const emptyLesson = { title: '', source: '', url: '', progress: 0, status: 'NOT_STARTED', notes: '', skillId: '' }

export default function LearningPage() {
  const [skills, setSkills] = useState([])
  const [lessons, setLessons] = useState([])
  const [lessonForm, setLessonForm] = useState(emptyLesson)
  const [editingLesson, setEditingLesson] = useState(null)
  const [query, setQuery] = useState('')
  const [error, setError] = useState('')
  const [panel, setPanel] = useState('results')
  const [filterId, setFilterId] = useState(null)
  const { confirm } = useDialog()

  async function load() {
    const [skillData, lessonData] = await Promise.all([api('/api/skills'), api('/api/learning')])
    setSkills(skillData)
    setLessons(lessonData)
  }

  useEffect(() => {
    load().catch((err) => setError(err.message))
  }, [])

  const visibleLessons = useMemo(() => lessons.filter((lesson) => {
    const matchesSkill = filterId == null || lesson.skillId === filterId
    return matchesSkill && includesText(query, lesson.title, lesson.source, lesson.notes, lesson.skillName)
  }), [lessons, filterId, query])

  function openNew() {
    setEditingLesson(null)
    setLessonForm({ ...emptyLesson, skillId: filterId || '' })
    setPanel('entry')
  }

  function editLesson(lesson) {
    setEditingLesson(lesson.id)
    setLessonForm({
      title: lesson.title,
      source: lesson.source || '',
      url: lesson.url || '',
      progress: lesson.progress,
      status: lesson.status,
      notes: lesson.notes || '',
      skillId: lesson.skillId || ''
    })
    setPanel('entry')
  }

  async function saveLesson(event) {
    event.preventDefault()
    setError('')
    const body = {
      ...lessonForm,
      skillId: lessonForm.skillId ? Number(lessonForm.skillId) : null,
      progress: Number(lessonForm.progress),
      source: lessonForm.source || null,
      url: lessonForm.url || null,
      notes: lessonForm.notes || null
    }
    try {
      if (editingLesson) await api(`/api/learning/${editingLesson}`, { method: 'PUT', body })
      else await api('/api/learning', { method: 'POST', body })
      setEditingLesson(null)
      setLessonForm(emptyLesson)
      await load()
      setPanel('results')
    } catch (err) {
      setError(err.message)
    }
  }

  async function removeLesson(id) {
    if (!await confirm({
      title: 'Kaydı sil',
      message: 'Bu ders/kurs kaydı kalıcı olarak silinecek. Bu işlem geri alınamaz.',
      confirmLabel: 'Sil',
      tone: 'danger'
    })) return
    await api(`/api/learning/${id}`, { method: 'DELETE' })
    if (editingLesson === id) {
      setEditingLesson(null)
      setLessonForm(emptyLesson)
    }
    await load()
    setPanel('results')
  }

  return (
    <section>
      <PageHeader title="Dersler/Kurslar" subtitle="İzlediğin dersleri ve kursları buradan takip et." />
      <Banner error={error} />
      <Tabs value={panel} onChange={setPanel} options={[['entry', 'Kayıt'], ['results', 'Sonuçlar']]} />
      {panel === 'entry' ? (
        <form className="card form-grid" onSubmit={saveLesson}>
          <h2>{editingLesson ? 'Ders/kurs güncelle' : 'Ders/kurs ekle'}</h2>
          <Field label="Başlık"><input value={lessonForm.title} onChange={(event) => setLessonForm({ ...lessonForm, title: event.target.value })} required /></Field>
          <Field label="Beceri">
            <select value={lessonForm.skillId} onChange={(event) => setLessonForm({ ...lessonForm, skillId: event.target.value })}>
              <option value="">Bağsız</option>
              {skills.map((skill) => <option key={skill.id} value={skill.id}>{skill.name}</option>)}
            </select>
          </Field>
          <Field label="Kaynak"><input value={lessonForm.source} onChange={(event) => setLessonForm({ ...lessonForm, source: event.target.value })} placeholder="YouTube, Udemy..." /></Field>
          <Field label="Bağlantı"><input value={lessonForm.url} onChange={(event) => setLessonForm({ ...lessonForm, url: event.target.value })} /></Field>
          <Field label="Durum">
            <select value={lessonForm.status} onChange={(event) => setLessonForm({ ...lessonForm, status: event.target.value })}>
              {Object.entries(learningStatus).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </Field>
          <Field label={`İlerleme %${lessonForm.progress}`}>
            <input type="range" min="0" max="100" value={lessonForm.progress} onChange={(event) => setLessonForm({ ...lessonForm, progress: Number(event.target.value) })} />
          </Field>
          <Field label="Not"><textarea rows="3" value={lessonForm.notes} onChange={(event) => setLessonForm({ ...lessonForm, notes: event.target.value })} /></Field>
          <div className="actions">
            <button className="btn primary" type="submit">{editingLesson ? 'Güncelle' : 'Ekle'}</button>
            {editingLesson ? <button className="btn danger" type="button" onClick={() => removeLesson(editingLesson)}>Sil</button> : null}
            <button className="btn ghost" type="button" onClick={() => { setEditingLesson(null); setLessonForm(emptyLesson); setPanel('results') }}>Vazgeç</button>
          </div>
        </form>
      ) : (
        <div className="stack">
          <div className="row-between">
            <input className="search" placeholder="Ders veya kurs ara" value={query} onChange={(event) => setQuery(event.target.value)} />
            <button className="btn ghost" type="button" onClick={openNew}>Yeni ders/kurs</button>
          </div>
          <div className="chips">
            <button type="button" className={filterId == null ? 'chip active' : 'chip'} onClick={() => setFilterId(null)}>Tümü</button>
            {skills.map((skill) => (
              <button key={skill.id} type="button" className={filterId === skill.id ? 'chip active' : 'chip'} onClick={() => setFilterId(skill.id)}>{skill.name}</button>
            ))}
          </div>
          {visibleLessons.length === 0 ? <Empty>Bu görünümde ders/kurs yok.</Empty> : visibleLessons.map((lesson) => (
            <article key={lesson.id} className="record">
              <div className="record-body">
                <strong>{lesson.title}</strong>
                <div className="meta">
                  <span>{lesson.skillName || 'Bağsız'}</span>
                  <span>{lesson.source || 'Kaynak yok'}</span>
                  <span>{learningStatus[lesson.status]}</span>
                  <span>%{lesson.progress}</span>
                </div>
                <Progress value={lesson.progress} />
                {lesson.notes ? <p>{lesson.notes}</p> : null}
                {lesson.url ? <a href={lesson.url} target="_blank" rel="noreferrer">Derse git</a> : null}
              </div>
              <div className="actions">
                <button className="btn ghost" type="button" onClick={() => editLesson(lesson)}>Düzenle</button>
                <button className="btn danger" type="button" onClick={() => removeLesson(lesson.id)}>Sil</button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
