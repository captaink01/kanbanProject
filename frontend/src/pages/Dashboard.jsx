import { Link } from 'react-router-dom';
import { Plus, ArrowUpRight, Trash2, Pencil } from 'lucide-react';
import { Menu } from '../components/Controls';
export default function Dashboard({ projects, open }) {
  return (
    <div className="overview">
      <div className="row spread">
        <h1>All projects</h1>
        <button className="primary" onClick={() => open({})}>
          <Plus />
          New project
        </button>
      </div>
      <div className="project-grid">
        {projects.map((p, i) => (
          <article className="project-card" key={p.id}>
            <div className="row spread">
              <span className={'marker color' + (i % 5)} />
              <Menu name={p.name}>
                <button onClick={() => open({ item: p })}>
                  <Pencil />
                  Rename
                </button>
                <button className="red" onClick={() => open({ item: p, remove: true })}>
                  <Trash2 />
                  Delete
                </button>
              </Menu>
            </div>
            <Link to={'/projects/' + p.id}>
              <h2>
                {p.name}
                <ArrowUpRight />
              </h2>
              <progress value={p.completed || 0} max={p.total || 1} />
              <p>
                {p.completed || 0} of {p.total || 0} tasks done
              </p>
            </Link>
          </article>
        ))}
      </div>
      {!projects.length && (
        <section className="empty">
          <h2>Start your first project</h2>
          <p>Each project starts with To do, In progress and Done.</p>
          <button className="secondary" onClick={() => open({})}>
            Create a project
          </button>
        </section>
      )}
    </div>
  );
}
