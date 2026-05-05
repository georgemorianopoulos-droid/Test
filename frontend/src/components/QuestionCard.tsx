import { useState } from 'react'
import { Sparkles, Pencil, Trash2, Check, X } from 'lucide-react'
import type { Question } from '../api/client'
import { questionsApi } from '../api/client'
import TopicBadge from './TopicBadge'

interface Props {
  question: Question
  onUpdate?: (updated: Question) => void
  onDelete?: (id: string) => void
  onGenerate?: (question: Question) => void
  selectable?: boolean
  selected?: boolean
  onSelect?: (question: Question) => void
}

export default function QuestionCard({
  question,
  onUpdate,
  onDelete,
  onGenerate,
  selectable,
  selected,
  onSelect,
}: Props) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<Partial<Question>>({})
  const [saving, setSaving] = useState(false)

  const handleSave = async () => {
    setSaving(true)
    try {
      const updated = await questionsApi.update(question.id, draft)
      onUpdate?.(updated)
      setEditing(false)
      setDraft({})
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!confirm('Delete this question?')) return
    await questionsApi.delete(question.id)
    onDelete?.(question.id)
  }

  const imgUrl = questionsApi.imageUrl(question.id)

  return (
    <div
      className={`bg-white rounded-xl border-2 transition-colors ${
        selected ? 'border-ib-blue' : 'border-gray-200 hover:border-gray-300'
      } overflow-hidden`}
    >
      {/* Image */}
      <div
        className={`p-3 bg-gray-50 cursor-pointer ${selectable ? 'hover:bg-blue-50' : ''}`}
        onClick={() => selectable && onSelect?.(question)}
      >
        <img
          src={imgUrl}
          alt={`Question ${question.question_number}`}
          className="question-img mx-auto"
          loading="lazy"
        />
      </div>

      {/* Footer */}
      <div className="px-3 py-2 flex flex-wrap items-center gap-1.5">
        <span className="text-xs font-mono text-gray-500 mr-1">#{question.question_number}</span>

        {question.topic && <TopicBadge label={question.topic} type="topic" />}
        {question.difficulty && <TopicBadge label={question.difficulty} type="difficulty" />}
        {question.course && <TopicBadge label={question.course} type="generic" />}
        {question.level && <TopicBadge label={question.level} type="generic" />}
        {question.marks != null && (
          <span className="ml-auto text-xs font-semibold text-gray-600">{question.marks} mk</span>
        )}

        {/* Action buttons */}
        <div className="flex gap-1 ml-1">
          {onGenerate && (
            <button
              className="p-1 rounded hover:bg-yellow-50 text-yellow-600"
              title="Generate similar question"
              onClick={() => onGenerate(question)}
            >
              <Sparkles size={14} />
            </button>
          )}
          {onUpdate && !editing && (
            <button
              className="p-1 rounded hover:bg-gray-100 text-gray-500"
              title="Edit tags"
              onClick={() => { setEditing(true); setDraft({}) }}
            >
              <Pencil size={14} />
            </button>
          )}
          {onDelete && (
            <button
              className="p-1 rounded hover:bg-red-50 text-red-400"
              title="Delete"
              onClick={handleDelete}
            >
              <Trash2 size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Inline edit panel */}
      {editing && (
        <div className="px-3 pb-3 pt-1 border-t border-gray-100 space-y-2 text-xs">
          {(['topic', 'subtopic', 'course', 'level', 'difficulty'] as const).map((field) => (
            <div key={field} className="flex items-center gap-2">
              <span className="w-16 text-gray-500 capitalize">{field}</span>
              <input
                className="flex-1 border rounded px-1.5 py-0.5 text-xs"
                defaultValue={(question[field] as string) ?? ''}
                onChange={(e) => setDraft((d) => ({ ...d, [field]: e.target.value || null }))}
              />
            </div>
          ))}
          <div className="flex items-center gap-2">
            <span className="w-16 text-gray-500">marks</span>
            <input
              type="number"
              className="flex-1 border rounded px-1.5 py-0.5 text-xs"
              defaultValue={question.marks ?? ''}
              onChange={(e) => setDraft((d) => ({ ...d, marks: e.target.value ? Number(e.target.value) : null }))}
            />
          </div>
          <div className="flex gap-2 justify-end pt-1">
            <button
              className="flex items-center gap-1 px-2 py-1 rounded bg-gray-100 hover:bg-gray-200 text-gray-600"
              onClick={() => setEditing(false)}
            >
              <X size={12} /> Cancel
            </button>
            <button
              className="flex items-center gap-1 px-2 py-1 rounded bg-ib-blue text-white hover:bg-ib-lightblue disabled:opacity-50"
              onClick={handleSave}
              disabled={saving}
            >
              <Check size={12} /> Save
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
