import { Routes, Route } from 'react-router-dom';
import { MainLayout } from './components/MainLayout';
import { Home } from './pages/Home';
import { Projects } from './pages/Projects';
import { Education } from './pages/Education';
import { Hobbies } from './pages/Hobbies';
import { NotFound } from './pages/NotFound';
import { projects } from './data/projects';
import { ProjectLayout } from './components/ProjectLayout';
import { CitadelsDemo } from './pages/demos/CitadelsDemo';
import { Comp2017Demo } from './pages/demos/Comp2017Demo';
import { FungiDemo } from './pages/demos/FungiDemo';

function App() {
  return (
    <Routes>
      <Route path="/" element={<MainLayout />}>
        <Route index element={<Home />} />
        <Route path="projects" element={<Projects />} />
        <Route path="projects/citadel-game/demo" element={<CitadelsDemo />} />
        <Route path="projects/mushroom-detection/demo" element={<FungiDemo />} />
        <Route path="projects/pointerpro-animate-service/demo" element={<Comp2017Demo />} />
        {projects.map((project) => (
          <Route
            key={project.slug}
            path={`projects/${project.slug}`}
            element={<ProjectLayout project={project} />}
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
