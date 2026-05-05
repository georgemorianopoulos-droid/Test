const BASE = '/api'

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...options?.headers },
    ...options,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }))
    throw new Error(err.detail || 'Request failed')
  }
  return res.json()
}

// ---------- Papers ----------
export interface Paper {
  id: string
  original_filename: string
  year: number | null
  course: string | null
  level: string | null
  paper_number: number | null
  processing_status: string
  total_questions: number
  error_message: string | null
}

export const papersApi = {
  list: () => request<Paper[]>('/papers/'),
  get: (id: string) => request<Paper>(`/papers/${id}`),
  delete: (id: string) => request<{ ok: boolean }>(`/papers/${id}`, { method: 'DELETE' }),
  upload: (formData: FormData) =>
    fetch(`${BASE}/papers/upload`, { method: 'POST', body: formData }).then(async (r) => {
      if (!r.ok) {
        const err = await r.json().catch(() => ({ detail: r.statusText }))
        throw new Error(err.detail || 'Upload failed')
      }
      return r.json() as Promise<Paper>
    }),
}

// ---------- Questions ----------
export interface Question {
  id: string
  paper_id: string
  question_number: string
  image_path: string
  topic: string | null
  subtopic: string | null
  marks: number | null
  course: string | null
  level: string | null
  difficulty: string | null
  ai_confidence: number | null
  year: number | null
  paper_number: number | null
}

export interface QuestionFilters {
  course?: string
  level?: string
  topic?: string
  difficulty?: string
  year?: number
  min_marks?: number
  max_marks?: number
  skip?: number
  limit?: number
}

export const questionsApi = {
  list: (filters: QuestionFilters = {}) => {
    const params = new URLSearchParams()
    Object.entries(filters).forEach(([k, v]) => v !== undefined && params.set(k, String(v)))
    return request<Question[]>(`/questions/?${params}`)
  },
  get: (id: string) => request<Question>(`/questions/${id}`),
  update: (id: string, data: Partial<Question>) =>
    request<Question>(`/questions/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  delete: (id: string) => request<{ ok: boolean }>(`/questions/${id}`, { method: 'DELETE' }),
  imageUrl: (id: string) => `${BASE}/questions/${id}/image`,
}

// ---------- Exams ----------
export interface ExamQuestion {
  id: string
  question_id: string | null
  generated_question_id: string | null
  order_index: number
}

export interface Exam {
  id: string
  name: string
  course: string | null
  level: string | null
  target_marks: number | null
  actual_marks: number
  topics: string[] | null
  exam_questions: ExamQuestion[]
}

export interface BuildRequest {
  name: string
  course: string
  level: string
  target_marks: number
  topics: string[]
}

export const examsApi = {
  list: () => request<Exam[]>('/exams/'),
  get: (id: string) => request<Exam>(`/exams/${id}`),
  build: (data: BuildRequest) =>
    request<Exam>('/exams/build', { method: 'POST', body: JSON.stringify(data) }),
  delete: (id: string) => request<{ ok: boolean }>(`/exams/${id}`, { method: 'DELETE' }),
  addQuestion: (examId: string, questionId: string) =>
    request<{ ok: boolean }>(`/exams/${examId}/questions/${questionId}`, { method: 'POST' }),
  removeQuestion: (examId: string, eqId: string) =>
    request<{ ok: boolean }>(`/exams/${examId}/questions/${eqId}`, { method: 'DELETE' }),
}

// ---------- Generate ----------
export interface GeneratedQuestion {
  id: string
  source_question_id: string | null
  content: string
  markscheme: string | null
  topic: string | null
  subtopic: string | null
  marks: number | null
  level: string | null
  course: string | null
}

export const generateApi = {
  create: (source_question_id: string) =>
    request<GeneratedQuestion>('/generate/', {
      method: 'POST',
      body: JSON.stringify({ source_question_id }),
    }),
  list: () => request<GeneratedQuestion[]>('/generate/'),
  get: (id: string) => request<GeneratedQuestion>(`/generate/${id}`),
  delete: (id: string) => request<{ ok: boolean }>(`/generate/${id}`, { method: 'DELETE' }),
}

// ---------- Topics ----------
export interface TopicsData {
  topics: string[]
  courses: string[]
  levels: string[]
  by_course: Record<string, Record<string, string[]>>
}

export const topicsApi = {
  get: () => request<TopicsData>('/topics'),
}
