import { useCallback, useState, useEffect } from 'react'
import { useDropzone } from 'react-dropzone'
import { Upload as UploadIcon, FileText, CheckCircle, AlertCircle, Loader2, Trash2 } from 'lucide-react'
import { papersApi, type Paper } from '../api/client'

const STATUS_LABELS: Record<string, { label: string; colour: string; icon: React.ReactNode }> = {
  pending: { label: 'Queued', colour: 'text-gray-500', icon: <Loader2 size={14} className="animate-spin" /> },
  processing: { label: 'Processing…', colour: 'text-blue-600', icon: <Loader2 size={14} className="animate-spin" /> },
  completed: { label: 'Done', colour: 'text-green-600', icon: <CheckCircle size={14} /> },
  failed: { label: 'Failed', colour: 'text-red-500', icon: <AlertCircle size={14} /> },
}

export default function UploadPage() {
  const [papers, setPapers] = useState<Paper[]>([])
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Form metadata
  const [year, setYear] = useState('')
  const [course, setCourse] = useState('')
  const [level, setLevel] = useState('')
  const [paperNum, setPaperNum] = useState('')

  const loadPapers = async () => {
    const data = await papersApi.list()
    setPapers(data)
  }

  useEffect(() => { loadPapers() }, [])

  // Poll papers that are still processing
  useEffect(() => {
    const processing = papers.filter((p) => p.processing_status === 'pending' || p.processing_status === 'processing')
    if (processing.length === 0) return
    const id = setInterval(loadPapers, 3000)
    return () => clearInterval(id)
  }, [papers])

  const onDrop = useCallback(
    async (accepted: File[]) => {
      if (accepted.length === 0) return
      setUploading(true)
      setError(null)
      try {
        for (const file of accepted) {
          const fd = new FormData()
          fd.append('file', file)
          if (year) fd.append('year', year)
          if (course) fd.append('course', course)
          if (level) fd.append('level', level)
          if (paperNum) fd.append('paper_number', paperNum)
          await papersApi.upload(fd)
        }
        await loadPapers()
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : 'Upload failed')
      } finally {
        setUploading(false)
      }
    },
    [year, course, level, paperNum]
  )

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'application/pdf': ['.pdf'] },
    multiple: true,
  })

  const handleDelete = async (id: string) => {
    await papersApi.delete(id)
    setPapers((prev) => prev.filter((p) => p.id !== id))
  }

  return (
    <div className="p-8 max-w-3xl mx-auto">
      <h2 className="text-2xl font-bold text-gray-900 mb-1">Upload Exam Papers</h2>
      <p className="text-gray-500 mb-6 text-sm">
        Upload IB Mathematics PDF papers. Each page will be scanned and every question
        automatically cropped and categorised using AI.
      </p>

      {/* Metadata */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
        <div>
          <label className="block text-xs text-gray-500 mb-1">Year</label>
          <input
            type="number"
            placeholder="2024"
            value={year}
            onChange={(e) => setYear(e.target.value)}
            className="w-full border rounded-lg px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs text-gray-500 mb-1">Course</label>
          <select value={course} onChange={(e) => setCourse(e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm">
            <option value="">Auto</option>
            <option value="AA">AA</option>
            <option value="AI">AI</option>
          </select>
        </div>
        <div>
          <label className="block text-xs text-gray-500 mb-1">Level</label>
          <select value={level} onChange={(e) => setLevel(e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm">
            <option value="">Auto</option>
            <option value="SL">SL</option>
            <option value="HL">HL</option>
          </select>
        </div>
        <div>
          <label className="block text-xs text-gray-500 mb-1">Paper #</label>
          <select value={paperNum} onChange={(e) => setPaperNum(e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm">
            <option value="">Auto</option>
            <option value="1">1</option>
            <option value="2">2</option>
            <option value="3">3</option>
          </select>
        </div>
      </div>

      {/* Drop zone */}
      <div
        {...getRootProps()}
        className={`border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-colors ${
          isDragActive ? 'border-ib-blue bg-blue-50' : 'border-gray-300 hover:border-gray-400 bg-white'
        }`}
      >
        <input {...getInputProps()} />
        {uploading ? (
          <div className="flex flex-col items-center gap-2 text-gray-500">
            <Loader2 size={32} className="animate-spin text-ib-blue" />
            <span className="text-sm">Uploading…</span>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2 text-gray-400">
            <UploadIcon size={32} />
            <p className="text-sm font-medium">Drop PDF files here, or click to browse</p>
            <p className="text-xs">You can drop multiple papers at once</p>
          </div>
        )}
      </div>

      {error && (
        <div className="mt-3 flex items-center gap-2 text-red-600 text-sm bg-red-50 rounded-lg px-3 py-2">
          <AlertCircle size={15} /> {error}
        </div>
      )}

      {/* Papers list */}
      {papers.length > 0 && (
        <div className="mt-8">
          <h3 className="text-sm font-semibold text-gray-700 mb-3">Uploaded Papers</h3>
          <div className="space-y-2">
            {papers.map((paper) => {
              const s = STATUS_LABELS[paper.processing_status] ?? STATUS_LABELS.pending
              return (
                <div key={paper.id} className="bg-white border rounded-xl px-4 py-3 flex items-center gap-3">
                  <FileText size={18} className="text-gray-400 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{paper.original_filename}</p>
                    <p className="text-xs text-gray-400">
                      {[paper.course, paper.level, paper.year && `${paper.year}`, paper.paper_number && `Paper ${paper.paper_number}`]
                        .filter(Boolean)
                        .join(' · ') || 'No metadata'}
                      {paper.total_questions > 0 && ` · ${paper.total_questions} questions`}
                    </p>
                    {paper.error_message && (
                      <p className="text-xs text-red-500 truncate mt-0.5">{paper.error_message}</p>
                    )}
                  </div>
                  <div className={`flex items-center gap-1 text-xs font-medium ${s.colour}`}>
                    {s.icon} {s.label}
                  </div>
                  <button
                    className="p-1.5 rounded hover:bg-red-50 text-gray-400 hover:text-red-500"
                    onClick={() => handleDelete(paper.id)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
