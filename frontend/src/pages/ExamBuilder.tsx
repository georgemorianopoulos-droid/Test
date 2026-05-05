import { useEffect, useState } from 'react'
import { Plus, Printer, Trash2, ClipboardList, CheckSquare } from 'lucide-react'
import { examsApi, questionsApi, topicsApi, type Exam, type Question, type TopicsData } from '../api/client'
import QuestionCard from '../components/QuestionCard'
import TopicBadge from '../components/TopicBadge'

export default function ExamBuilderPage() {
  const [topicsData, setTopicsData] = useState<TopicsData | null>(null)
  const [exams, setExams] = useState<Exam[]>([])
  const [activeExam, setActiveExam] = useState<Exam | null>(null)
  const [examQuestions, setExamQuestions] = useState<Question[]>([])

  // Build form
  const [name, setName] = useState('')
  const [course, setCourse] = useState('AA')
  const [level, setLevel] = useState('SL')
  const [targetMarks, setTargetMarks] = useState('60')
  const [selectedTopics, setSelectedTopics] = useState<string[]>([])
  const [building, setBuilding] = useState(false)
  const [buildError, setBuildError] = useState<string | null>(null)

  useEffect(() => { topicsApi.get().then(setTopicsData) }, [])
  useEffect(() => { examsApi.list().then(setExams) }, [])

  const toggleTopic = (t: string) =>
    setSelectedTopics((prev) => prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t])

  const handleBuild = async () => {
    if (!name.trim()) { setBuildError('Enter an exam name'); return }
    if (selectedTopics.length === 0) { setBuildError('Select at least one topic'); return }
    setBuilding(true)
    setBuildError(null)
    try {
      const exam = await examsApi.build({
        name: name.trim(),
        course,
        level,
        target_marks: Number(targetMarks),
        topics: selectedTopics,
      })
      setExams((prev) => [exam, ...prev])
      await openExam(exam)
    } catch (e: unknown) {
      setBuildError(e instanceof Error ? e.message : 'Build failed')
    } finally {
      setBuilding(false)
    }
  }

  const openExam = async (exam: Exam) => {
    setActiveExam(exam)
    const qs: Question[] = []
    for (const eq of exam.exam_questions) {
      if (eq.question_id) {
        try {
          const q = await questionsApi.get(eq.question_id)
          qs.push(q)
        } catch { /* skip */ }
      }
    }
    setExamQuestions(qs)
  }

  const handleDeleteExam = async (id: string) => {
    await examsApi.delete(id)
    setExams((prev) => prev.filter((e) => e.id !== id))
    if (activeExam?.id === id) { setActiveExam(null); setExamQuestions([]) }
  }

  const handlePrint = () => window.print()

  return (
    <div className="flex h-full">
      {/* Left panel — builder form + exam list */}
      <div className="w-72 flex-shrink-0 border-r overflow-y-auto bg-white p-5 space-y-6 no-print">
        <div>
          <h2 className="text-lg font-bold text-gray-900 mb-3">Build New Exam</h2>
          <div className="space-y-3">
            <input
              placeholder="Exam name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full border rounded-lg px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <select value={course} onChange={(e) => setCourse(e.target.value)} className="border rounded-lg px-2 py-2 text-sm">
                <option value="AA">AA</option>
                <option value="AI">AI</option>
              </select>
              <select value={level} onChange={(e) => setLevel(e.target.value)} className="border rounded-lg px-2 py-2 text-sm">
                <option value="SL">SL</option>
                <option value="HL">HL</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Target marks</label>
              <input
                type="number"
                value={targetMarks}
                onChange={(e) => setTargetMarks(e.target.value)}
                className="w-full border rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-2">Topics</label>
              <div className="flex flex-wrap gap-1.5">
                {topicsData?.topics.map((t) => (
                  <button
                    key={t}
                    onClick={() => toggleTopic(t)}
                    className={`text-xs px-2 py-1 rounded-full border transition-colors ${
                      selectedTopics.includes(t)
                        ? 'bg-ib-blue text-white border-ib-blue'
                        : 'border-gray-300 hover:border-gray-400'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
            {buildError && <p className="text-xs text-red-500">{buildError}</p>}
            <button
              className="w-full flex items-center justify-center gap-2 bg-ib-blue text-white rounded-lg py-2.5 text-sm font-medium hover:bg-ib-lightblue disabled:opacity-50"
              onClick={handleBuild}
              disabled={building}
            >
              <Plus size={15} /> {building ? 'Building…' : 'Build Exam'}
            </button>
          </div>
        </div>

        {/* Previous exams */}
        {exams.length > 0 && (
          <div>
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Saved Exams</h3>
            <div className="space-y-1">
              {exams.map((e) => (
                <div
                  key={e.id}
                  className={`flex items-center gap-2 px-2 py-2 rounded-lg cursor-pointer text-sm group ${
                    activeExam?.id === e.id ? 'bg-blue-50 text-ib-blue' : 'hover:bg-gray-50'
                  }`}
                  onClick={() => openExam(e)}
                >
                  <ClipboardList size={14} className="flex-shrink-0 text-gray-400" />
                  <span className="flex-1 truncate">{e.name}</span>
                  <span className="text-xs text-gray-400">{e.actual_marks}mk</span>
                  <button
                    className="opacity-0 group-hover:opacity-100 p-0.5 hover:text-red-500"
                    onClick={(ev) => { ev.stopPropagation(); handleDeleteExam(e.id) }}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Right panel — exam preview */}
      <div className="flex-1 overflow-y-auto p-6">
        {!activeExam ? (
          <div className="flex flex-col items-center justify-center h-full text-gray-400 gap-3">
            <CheckSquare size={48} />
            <p>Build or select an exam to preview it here</p>
          </div>
        ) : (
          <>
            <div className="flex items-start justify-between mb-5 no-print">
              <div>
                <h2 className="text-xl font-bold text-gray-900">{activeExam.name}</h2>
                <div className="flex items-center gap-2 mt-1">
                  {activeExam.course && <TopicBadge label={activeExam.course} type="generic" />}
                  {activeExam.level && <TopicBadge label={activeExam.level} type="generic" />}
                  <span className="text-xs text-gray-500">{activeExam.actual_marks} / {activeExam.target_marks} marks</span>
                </div>
              </div>
              <button
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-gray-100 hover:bg-gray-200 text-sm font-medium"
                onClick={handlePrint}
              >
                <Printer size={15} /> Print
              </button>
            </div>

            {examQuestions.length === 0 ? (
              <p className="text-gray-400 text-sm">No questions loaded.</p>
            ) : (
              <div className="space-y-6">
                {examQuestions.map((q, i) => (
                  <div key={q.id} className="print-question">
                    <p className="text-xs font-semibold text-gray-400 mb-2 no-print">Question {i + 1}</p>
                    <img
                      src={questionsApi.imageUrl(q.id)}
                      alt={`Question ${q.question_number}`}
                      className="max-w-2xl w-full rounded border border-gray-200 bg-white"
                    />
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
