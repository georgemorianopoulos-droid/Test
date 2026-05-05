import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import UploadPage from './pages/Upload'
import QuestionBankPage from './pages/QuestionBank'
import ExamBuilderPage from './pages/ExamBuilder'
import GeneratorPage from './pages/Generator'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<Navigate to="/upload" replace />} />
        <Route path="upload" element={<UploadPage />} />
        <Route path="questions" element={<QuestionBankPage />} />
        <Route path="exam-builder" element={<ExamBuilderPage />} />
        <Route path="generator" element={<GeneratorPage />} />
      </Route>
    </Routes>
  )
}
