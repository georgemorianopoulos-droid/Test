import { useEffect, useState } from 'react'
import { Sparkles, BookOpen, Trash2, Copy, Check } from 'lucide-react'
import katex from 'katex'
import { questionsApi, generateApi, topicsApi, type Question, type GeneratedQuestion, type TopicsData } from '../api/client'
import QuestionCard from '../components/QuestionCard'
import TopicBadge from '../components/TopicBadge'

function renderLatex(text: string): string {
  // Replace display math $$...$$
  let result = text.replace(/\$\$([\s\S]+?)\$\$/g, (_, math) => {
    try {
      return `<div class="katex-display-wrapper">${katex.renderToString(math.trim(), { displayMode: true, throwOnError: false })}</div>`
    } catch { return `<div>$$${math}$$</div>` }
  })
  // Replace inline math $...$
  result = result.replace(/\$([^\n$]+?)\$/g, (_, math) => {
    try {
      return katex.renderToString(math.trim(), { displayMode: false, throwOnError: false })
    } catch { return `$${math}$` }
  })
  // Replace newlines with <br>
  result = result.replace(/\n/g, '<br/>')
  return result
}

export default function GeneratorPage() {
  const [topicsData, setTopicsData] = useState<TopicsData | null>(null)

  // Source question bank (filtered)
  const [questions, setQuestions] = useState<Question[]>([])
  const [course, setCourse] = useState('')
  const [level, setLevel] = useState('')
  const [topic, setTopic] = useState('')
  const [loadingQuestions, setLoadingQuestions] = useState(true)

  // Generated questions
  const [generated, setGenerated] = useState<GeneratedQuestion[]>([])
  const [generating, setGenerating] = useState<string | null>(null) // question id being generated
  const [activeGen, setActiveGen] = useState<GeneratedQuestion | null>(null)

  const [copied, setCopied] = useState(false)

  useEffect(() => { topicsApi.get().then(setTopicsData) }, [])
  useEffect(() => {
    generateApi.list().then(setGenerated)
  }, [])

  const loadQuestions = async () => {
    setLoadingQuestions(true)
    try {
      const data = await questionsApi.list({
        course: course || undefined,
        level: level || undefined,
        topic: topic || undefined,
        limit: 100,
      })
      setQuestions(data)
    } finally {
      setLoadingQuestions(false)
    }
  }

  useEffect(() => { loadQuestions() }, [course, level, topic])

  const handleGenerate = async (q: Question) => {
    setGenerating(q.id)
    try {
      const gq = await generateApi.create(q.id)
      setGenerated((prev) => [gq, ...prev])
      setActiveGen(gq)
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : 'Generation failed')
    } finally {
      setGenerating(null)
    }
  }

  const handleDelete = async (id: string) => {
    await generateApi.delete(id)
    setGenerated((prev) => prev.filter((g) => g.id !== id))
    if (activeGen?.id === id) setActiveGen(null)
  }

  const handleCopy = () => {
    if (!activeGen) return
    const text = `${activeGen.content}\n\n---\nMarkscheme:\n${activeGen.markscheme ?? ''}`
    navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="flex h-full">
      {/* Left — source questions */}
      <div className="w-80 flex-shrink-0 border-r overflow-y-auto bg-white">
        <div className="p-4 border-b sticky top-0 bg-white z-10">
          <h2 className="text-base font-bold text-gray-900 mb-3">Source Questions</h2>
          <div className="space-y-2">
            <select value={course} onChange={(e) => setCourse(e.target.value)} className="w-full border rounded-lg px-2 py-1.5 text-sm">
              <option value="">All Courses</option>
              {topicsData?.courses.map((c) => <option key={c}>{c}</option>)}
            </select>
            <select value={level} onChange={(e) => setLevel(e.target.value)} className="w-full border rounded-lg px-2 py-1.5 text-sm">
              <option value="">All Levels</option>
              {topicsData?.levels.map((l) => <option key={l}>{l}</option>)}
            </select>
            <select value={topic} onChange={(e) => setTopic(e.target.value)} className="w-full border rounded-lg px-2 py-1.5 text-sm">
              <option value="">All Topics</option>
              {topicsData?.topics.map((t) => <option key={t}>{t}</option>)}
            </select>
          </div>
        </div>
        <div className="p-3 space-y-3">
          {loadingQuestions ? (
            <p className="text-sm text-gray-400 text-center py-8">Loading…</p>
          ) : questions.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-8">No questions found</p>
          ) : (
            questions.map((q) => (
              <QuestionCard
                key={q.id}
                question={q}
                onGenerate={generating ? undefined : handleGenerate}
              />
            ))
          )}
          {generating && (
            <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-ib-blue text-white px-5 py-3 rounded-full text-sm flex items-center gap-2 shadow-lg">
              <Sparkles size={15} className="animate-pulse" /> Generating question…
            </div>
          )}
        </div>
      </div>

      {/* Middle — generated history */}
      <div className="w-60 flex-shrink-0 border-r overflow-y-auto bg-gray-50">
        <div className="p-4 border-b sticky top-0 bg-gray-50">
          <h3 className="text-sm font-semibold text-gray-700">Generated ({generated.length})</h3>
        </div>
        {generated.length === 0 ? (
          <p className="text-xs text-gray-400 text-center py-8">None yet — click the ✨ button on a question</p>
        ) : (
          <div className="p-2 space-y-1">
            {generated.map((g) => (
              <div
                key={g.id}
                className={`flex items-start gap-2 px-3 py-2.5 rounded-lg cursor-pointer text-sm group ${
                  activeGen?.id === g.id ? 'bg-white border border-blue-200' : 'hover:bg-white'
                }`}
                onClick={() => setActiveGen(g)}
              >
                <BookOpen size={13} className="flex-shrink-0 mt-0.5 text-gray-400" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium truncate">{g.topic ?? 'Unknown topic'}</p>
                  <p className="text-xs text-gray-400">{g.marks ?? '?'} marks · {g.level ?? '?'}</p>
                </div>
                <button
                  className="opacity-0 group-hover:opacity-100 p-0.5 text-gray-400 hover:text-red-500"
                  onClick={(e) => { e.stopPropagation(); handleDelete(g.id) }}
                >
                  <Trash2 size={11} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Right — active generated question */}
      <div className="flex-1 overflow-y-auto p-6">
        {!activeGen ? (
          <div className="flex flex-col items-center justify-center h-full text-gray-400 gap-3">
            <Sparkles size={48} />
            <p className="text-sm">Select a question from the left and click ✨ to generate a new one</p>
          </div>
        ) : (
          <div className="max-w-2xl">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                {activeGen.topic && <TopicBadge label={activeGen.topic} type="topic" />}
                {activeGen.course && <TopicBadge label={activeGen.course} type="generic" />}
                {activeGen.level && <TopicBadge label={activeGen.level} type="generic" />}
                {activeGen.marks != null && (
                  <span className="text-xs text-gray-500">{activeGen.marks} marks</span>
                )}
              </div>
              <button
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-sm hover:bg-gray-50"
                onClick={handleCopy}
              >
                {copied ? <><Check size={13} className="text-green-500" /> Copied</> : <><Copy size={13} /> Copy</>}
              </button>
            </div>

            <div className="bg-white border rounded-xl p-5 mb-4">
              <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Question</h3>
              <div
                className="math-content prose prose-sm max-w-none"
                dangerouslySetInnerHTML={{ __html: renderLatex(activeGen.content) }}
              />
            </div>

            {activeGen.markscheme && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-5">
                <h3 className="text-xs font-semibold text-emerald-700 uppercase tracking-wide mb-3">Markscheme</h3>
                <div
                  className="math-content prose prose-sm max-w-none text-emerald-900"
                  dangerouslySetInnerHTML={{ __html: renderLatex(activeGen.markscheme) }}
                />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
