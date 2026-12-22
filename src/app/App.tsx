import { Route, Routes } from 'react-router-dom';
import Layout from '@/app/Layout';
import { usePageTransition } from '@/app/usePageTransition';
import DashboardPage from '@/features/dashboard/DashboardPage';
import RoadmapsPage from '@/features/roadmaps/RoadmapsPage';
import RoadmapDetailPage from '@/features/roadmaps/RoadmapDetailPage';
import StudyPage from '@/features/study/StudyPage';
import CalendarPage from '@/features/calendar/CalendarPage';
import LibraryPage from '@/features/library/LibraryPage';
import ProgressPage from '@/features/progress/ProgressPage';
import NotesPage from '@/features/notes/NotesPage';
import ProfilePage from '@/features/profile/ProfilePage';
import ReportPage from '@/features/report/ReportPage';
import NotFoundPage from '@/app/NotFoundPage';

export default function App() {
  const location = usePageTransition();
  return (
    <Routes location={location}>
      <Route element={<Layout />}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/roadmaps" element={<RoadmapsPage />} />
        <Route path="/roadmaps/:roadmapId" element={<RoadmapDetailPage />} />
        <Route path="/study/:lessonId" element={<StudyPage />} />
        <Route path="/calendar" element={<CalendarPage />} />
        <Route path="/library" element={<LibraryPage />} />
        <Route path="/progress" element={<ProgressPage />} />
        <Route path="/notes" element={<NotesPage />} />
        <Route path="/perfil" element={<ProfilePage />} />
        <Route path="/relatorio" element={<ReportPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
