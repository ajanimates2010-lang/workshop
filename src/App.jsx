import { lazy, Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import Home from './pages/Home.jsx';

// Secondary pages are lazy-loaded to keep the initial bundle small.
const ZonePage = lazy(() => import('./pages/ZonePage.jsx'));
const Productive = lazy(() => import('./pages/Productive.jsx'));
const QuizPage = lazy(() => import('./pages/QuizPage.jsx'));
const TeacherPage = lazy(() => import('./pages/TeacherPage.jsx'));
const BoredZone = lazy(() => import('./pages/BoredZone.jsx'));
const GamePage = lazy(() => import('./pages/GamePage.jsx'));
const Developers = lazy(() => import('./pages/Developers.jsx'));
const GameEditor = lazy(() => import('./pages/GameEditor.jsx'));
const ProjectsPage = lazy(() => import('./pages/ProjectsPage.jsx'));
const Profile = lazy(() => import('./pages/Profile.jsx'));
const Explore = lazy(() => import('./pages/Explore.jsx'));
const Help = lazy(() => import('./pages/Help.jsx'));
const NotFound = lazy(() => import('./pages/NotFound.jsx'));
const Workspace = lazy(() => import('./pages/Workspace.jsx'));
const Settings = lazy(() => import('./pages/Settings.jsx'));
const TopicPage = lazy(() => import('./pages/TopicPage.jsx'));
const SceneEditor = lazy(() => import('./pages/SceneEditor.jsx'));
const LevelEditor = lazy(() => import('./pages/LevelEditor.jsx'));

export default function App() {
  return (
    <Suspense fallback={<div className="container section muted" role="status">Loading…</div>}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="learn" element={<Productive />} />
          <Route path="learn/quiz" element={<QuizPage />} />
          <Route path="learn/worksheets" element={<TeacherPage />} />
          <Route path="learn/topic/:subjectId/:topicId" element={<TopicPage />} />
          <Route path="productive" element={<Productive />} />
          <Route path="productive/quiz" element={<QuizPage />} />
          <Route path="productive/teacher" element={<TeacherPage />} />
          <Route path="arcade" element={<BoredZone />} />
          <Route path="arcade/:gameId" element={<GamePage />} />
          <Route path="bored" element={<BoredZone />} />
          <Route path="bored/:gameId" element={<GamePage />} />
          <Route path="studio" element={<Developers />} />
          <Route path="studio/level/:projectId" element={<LevelEditor />} />
          <Route path="studio/editor/:templateId" element={<GameEditor />} />
          <Route path="studio/project/:projectId" element={<GameEditor />} />
          <Route path="studio/scene/new" element={<SceneEditor />} />
          <Route path="studio/scene/:projectId" element={<SceneEditor />} />
          <Route path="studio/projects" element={<ProjectsPage />} />
          <Route path="developers" element={<Developers />} />
          <Route path="developers/editor/:templateId" element={<GameEditor />} />
          <Route path="developers/project/:projectId" element={<GameEditor />} />
          <Route path="developers/projects" element={<ProjectsPage />} />
          <Route path="profile" element={<Profile />} />
          <Route path="workspace" element={<Workspace />} />
          <Route path="settings" element={<Settings />} />
          <Route path="explore" element={<Explore />} />
          <Route path="help" element={<Help />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
