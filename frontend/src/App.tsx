import { Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';
import { MainLayout } from './components/MainLayout';
import { Home } from './pages/Home';
import { Projects } from './pages/Projects';
import { Education } from './pages/Education';
import { Hobbies } from './pages/Hobbies';
import { NotFound } from './pages/NotFound';
import { ProjectDetails } from './pages/ProjectDetails';
import { projects } from './data/projects';
import { DEMOS, demoPath } from './demos/registry';

function App() {
  return (
    <Routes>
      <Route path="/" element={<MainLayout />}>
        <Route index element={<Home />} />
        <Route path="projects" element={<Projects />} />
        {Object.entries(DEMOS).map(([slug, Demo]) => (
          <Route
            key={`${slug}-demo`}
            path={demoPath(slug).slice(1)}
            element={
              <Suspense fallback={null}>
                <Demo />
              </Suspense>
            }
          />
        ))}
        {projects.map((project) => (
          <Route
            key={project.slug}
            path={`projects/${project.slug}`}
            element={<ProjectDetails project={project} />}
          />
        ))}
        <Route path="education" element={<Education />} />
        <Route path="hobbies" element={<Hobbies />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}

export default App;
