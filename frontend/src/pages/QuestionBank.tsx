import { useEffect, useState } from 'react'
import { Search, SlidersHorizontal } from 'lucide-react'
import { questionsApi, topicsApi, type Question, type TopicsData } from '../api/client'
import QuestionCard from '../components/QuestionCard'

export default function QuestionBankPage() {
  const [questions, setQuestions] = useState<Question[]>([])
  const [topicsData, setTopicsData] = useState<TopicsData | null>(null)
  const [loading, setLoading] = useState(true)

  // Filters
  const [course, setCourse] = useState('')
  const [level, setLevel] = useState('')
  const [topic, setTopic] = useState('')
  const [difficulty, setDifficulty] = useState('')
  const [minMarks, setMinMarks] = useState('')
  const [maxMarks, setMaxMarks] = useState('')

  const [showFilters, setShowFilters] = useState(false)

  useEffect(() => {
    topicsApi.get().then(setTopicsData)
  }, [])

  const load = async () => {
    setLoading(true)
    try {
      const data = await questionsApi.list({
        course: course || undefined,
        level: level || undefined,
        topic: topic || undefined,
        difficulty: difficulty || undefined,
        min_marks: minMarks ? Number(minMarks) : undefined,
        max_marks: maxMarks ? Number(maxMarks) : undefined,
        limit: 200,
      })
      setQuestions(data)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [course, level, topic, difficulty, minMarks, maxMarks])

  const handleUpdate = (updated: Question) =>
    setQuestions((prev) => prev.map((q) => (q.id === updated.id ? updated : q)))

  const handleDelete = (id: string) =>
    setQuestions((prev) => prev.filter((q) => q.id !== id))

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-5">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Question Bank</h2>
          <p className="text-sm text-gray-500 mt-0.5">{questions.length} questions</p>
        </div>
        <button
          className="flex items-center gap-2 px-3 py-2 rounded-lg border text-sm hover:bg-gray-50"
          onClick={() => setShowFilters((v) => !v)}
        >
          <SlidersHorizontal size={15} /> Filters
        </button>
      </div>

      {/* Filters */}
      {showFilters && (
        <div className="bg-white border rounded-xl p-4 mb-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <select value={course} onChange={(e) => setCourse(e.target.value)} className="border rounded-lg px-2 py-1.5 text-sm">
            <option value="">All Courses</option>
            {topicsData?.courses.map((c) => <option key={c}>{c}</option>)}
          </select>
          <select value={level} onChange={(e) => setLevel(e.target.value)} className="border rounded-lg px-2 py-1.5 text-sm">
            <option value="">All Levels</option>
            {topicsData?.levels.map((l) => <option key={l}>{l}</option>)}
          </select>
          <select value={topic} onChange={(e) => setTopic(e.target.value)} className="border rounded-lg px-2 py-1.5 text-sm">
            <option value="">All Topics</option>
            {topicsData?.topics.map((t) => <option key={t}>{t}</option>)}
          </select>
          <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)} className="border rounded-lg px-2 py-1.5 text-sm">
            <option value="">Any Difficulty</option>
            <option>Easy</option>
            <option>Medium</option>
            <option>Hard</option>
          </select>
          <input
            type="number" placeholder="Min marks" value={minMarks}
            onChange={(e) => setMinMarks(e.target.value)}
            className="border rounded-lg px-2 py-1.5 text-sm"
          />
          <input
            type="number" placeholder="Max marks" value={maxMarks}
            onChange={(e) => setMaxMarks(e.target.value)}
            className="border rounded-lg px-2 py-1.5 text-sm"
          />
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-20 text-gray-400">Loading…</div>
      ) : questions.length === 0 ? (
        <div className="flex flex-col items-center py-20 text-gray-400 gap-2">
          <Search size={32} />
          <p className="text-sm">No questions found. Upload some exam papers first.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {questions.map((q) => (
            <QuestionCard
              key={q.id}
              question={q}
              onUpdate={handleUpdate}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}
    </div>
  )
}
