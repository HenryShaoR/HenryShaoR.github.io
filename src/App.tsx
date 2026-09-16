import { Routes, Route } from 'react-router-dom';
import { MainLayout } from './components/MainLayout';
import { Home } from './pages/Home';
import { Projects } from './pages/Projects';
import { Education } from './pages/Education';
import { Hobbies } from './pages/Hobbies';
import { projects } from './data/projects.tsx';
import { ProjectLayout } from './components/ProjectLayout';

function App() {
  return (
    <Routes>
      <Route path="/" element={<MainLayout />}>
        <Route index element={<Home />} />
        <Route path="projects" element={<Projects />} />
        {projects.map((project) => (
          <Route path={`projects/${project.slug}`} element={
            <ProjectLayout project={project}>
              {project.page}
            </ProjectLayout>
          } />
        ))}
        <Route path="education" element={<Education />} />
        <Route path="hobbies" element={<Hobbies />} />
      </Route>
    </Routes>
  );
}

export default App;
