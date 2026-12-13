import { Navigate, Route, Routes } from 'react-router';
import { Background } from './components/Background.tsx';
import { Home } from './pages/Home.tsx';
import { HostSetup } from './pages/HostSetup.tsx';
import { HostGamePage } from './pages/HostGamePage.tsx';
import { PlayerPage } from './pages/PlayerPage.tsx';
import { QuizLibrary } from './pages/QuizLibrary.tsx';
import { QuizEditor } from './pages/QuizEditor.tsx';

export function App() {
  return (
    <>
      <Background />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/host" element={<HostSetup />} />
        <Route path="/host/:quizId" element={<HostGamePage />} />
        <Route path="/play" element={<PlayerPage />} />
        <Route path="/quizzes" element={<QuizLibrary />} />
        <Route path="/quizzes/new" element={<QuizEditor />} />
        <Route path="/quizzes/:quizId/edit" element={<QuizEditor />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
