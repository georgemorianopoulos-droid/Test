const TOPIC_COLOURS: Record<string, string> = {
  'Number & Algebra': 'bg-purple-100 text-purple-800',
  'Functions': 'bg-blue-100 text-blue-800',
  'Geometry & Trigonometry': 'bg-green-100 text-green-800',
  'Statistics & Probability': 'bg-orange-100 text-orange-800',
  'Calculus': 'bg-red-100 text-red-800',
}

const DIFFICULTY_COLOURS: Record<string, string> = {
  Easy: 'bg-emerald-100 text-emerald-800',
  Medium: 'bg-yellow-100 text-yellow-800',
  Hard: 'bg-red-100 text-red-800',
}

interface Props {
  label: string
  type?: 'topic' | 'difficulty' | 'generic'
  className?: string
}

export default function TopicBadge({ label, type = 'topic', className = '' }: Props) {
  let colour = 'bg-gray-100 text-gray-700'
  if (type === 'topic') colour = TOPIC_COLOURS[label] ?? colour
  if (type === 'difficulty') colour = DIFFICULTY_COLOURS[label] ?? colour

  return (
    <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${colour} ${className}`}>
      {label}
    </span>
  )
}
