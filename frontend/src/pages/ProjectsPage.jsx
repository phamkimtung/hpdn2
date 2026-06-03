import React, { useEffect, useState, useMemo } from 'react';
import { projects as projectsApi } from '../services/api';
import ProjectCard from '../components/ProjectCard';
import Modal from '../components/Modal';

const SORT_OPTIONS = [
  { value: 'health_asc',  label: 'Health (Worst first)' },
  { value: 'health_desc', label: 'Health (Best first)' },
  { value: 'deadline',    label: 'Deadline' },
  { value: 'name',        label: 'Name (A-Z)' },
];

function SkeletonCard() {
  return (
    <div className="glass-card" style={{ padding: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
        <div>
          <div className="skeleton" style={{ height: 14, width: 150, marginBottom: 8 }} />
          <div className="skeleton" style={{ height: 20, width: 80 }} />
        </div>
        <div className="skeleton" style={{ width: 72, height: 72, borderRadius: '50%' }} />
      </div>
      <div className="skeleton" style={{ height: 6, width: '100%', marginBottom: 12 }} />
      <div style={{ display: 'flex', gap: 8 }}>
        {[0,1,2].map(i => <div key={i} className="skeleton" style={{ width: 28, height: 28, borderRadius: '50%' }} />)}
      </div>
    </div>
  );
}

export default function ProjectsPage() {
  const [projectList, setProjectList] = useState([]);
  const [loading, setLoading]         = useState(true);
  const [error, setError]             = useState('');
  const [search, setSearch]           = useState('');
  const [sort, setSort]               = useState('health_asc');
  const [showModal, setShowModal]     = useState(false);
  const [creating, setCreating]       = useState(false);
  const [createError, setCreateError] = useState('');
  const [form, setForm] = useState({ name: '', description: '', deadline: '' });
  const [formErrors, setFormErrors]   = useState({});

  const fetchProjects = () => {
    setLoading(true);
    projectsApi.getAll()
      .then(res => {
        const payload = res.data?.data || res.data?.projects || res.data;
        setProjectList(Array.isArray(payload) ? payload : []);
      })
      .catch(err => setError(err.response?.data?.message || 'Failed to load projects.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchProjects(); }, []);

  const filtered = useMemo(() => {
    let list = [...projectList];
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(p => p.name?.toLowerCase().includes(q) || p.description?.toLowerCase().includes(q));
    }
    switch (sort) {
      case 'health_asc':  list.sort((a, b) => (a.health_score ?? 0) - (b.health_score ?? 0)); break;
      case 'health_desc': list.sort((a, b) => (b.health_score ?? 0) - (a.health_score ?? 0)); break;
      case 'deadline':    list.sort((a, b) => new Date(a.deadline || '9999') - new Date(b.deadline || '9999')); break;
      case 'name':        list.sort((a, b) => (a.name || '').localeCompare(b.name || '')); break;
    }
    return list;
  }, [projectList, search, sort]);

  const validateForm = () => {
    const errs = {};
    if (!form.name.trim()) errs.name = 'Project name is required';
    return errs;
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    const errs = validateForm();
    if (Object.keys(errs).length) { setFormErrors(errs); return; }
    setCreating(true);
    setCreateError('');
    try {
      await projectsApi.create({
        name: form.name.trim(),
        description: form.description.trim(),
        deadline: form.deadline || undefined,
      });
      setShowModal(false);
      setForm({ name: '', description: '', deadline: '' });
      setFormErrors({});
      fetchProjects();
    } catch (err) {
      setCreateError(err.response?.data?.message || 'Failed to create project.');
    } finally {
      setCreating(false);
    }
  };

  const handleFormChange = (e) => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
    if (formErrors[name]) setFormErrors(prev => ({ ...prev, [name]: '' }));
  };

  return (
    <div style={{ animation: 'fadeIn 0.3s ease' }}>
      {/* Header */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        marginBottom: 24, flexWrap: 'wrap', gap: 12,
      }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-primary)' }}>My Projects</h1>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', marginTop: 4 }}>
            {projectList.length} project{projectList.length !== 1 ? 's' : ''}
          </p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowModal(true)}>
          <span>+</span> New Project
        </button>
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: 12, marginBottom: 24, flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 240px', position: 'relative' }}>
          <span style={{
            position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)',
            color: 'var(--text-muted)', pointerEvents: 'none', fontSize: '0.9rem',
          }}>🔍</span>
          <input
            className="input"
            style={{ paddingLeft: 36 }}
            placeholder="Search projects..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <select
          className="input"
          style={{ flex: '0 1 200px' }}
          value={sort}
          onChange={e => setSort(e.target.value)}
        >
          {SORT_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </div>

      {/* Error */}
      {error && (
        <div style={{ textAlign: 'center', padding: '40px 20px' }}>
          <p style={{ color: 'var(--danger)', marginBottom: 12 }}>❌ {error}</p>
          <button className="btn btn-secondary" onClick={fetchProjects}>Retry</button>
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 16 }}>
          {[0,1,2,3,5,6].map(i => <SkeletonCard key={i} />)}
        </div>
      )}

      {/* Projects Grid */}
      {!loading && !error && (
        filtered.length > 0 ? (
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
            gap: 16,
          }}>
            {filtered.map(p => <ProjectCard key={p.id} project={p} />)}
          </div>
        ) : (
          <div className="empty-state">
            <div className="empty-state-icon">{search ? '🔍' : '📁'}</div>
            <h3>{search ? 'No projects match your search' : 'No projects yet'}</h3>
            <p>
              {search
                ? `Try a different search term`
                : 'Create your first project to get started tracking health and progress.'}
            </p>
            {!search && (
              <button className="btn btn-primary" onClick={() => setShowModal(true)} style={{ marginTop: 8 }}>
                + New Project
              </button>
            )}
          </div>
        )
      )}

      {/* Create Modal */}
      <Modal isOpen={showModal} onClose={() => { setShowModal(false); setCreateError(''); setFormErrors({}); }} title="Create New Project">
        <form onSubmit={handleCreate}>
          <div className="modal-body">
            {createError && (
              <div style={{
                background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)',
                borderRadius: 'var(--radius-md)', padding: '10px 14px',
                color: 'var(--danger)', fontSize: '0.875rem',
              }}>
                {createError}
              </div>
            )}
            <div className="form-group">
              <label className="form-label">Project Name *</label>
              <input
                className={`input ${formErrors.name ? 'error' : ''}`}
                name="name" value={form.name} onChange={handleFormChange}
                placeholder="My Awesome Project"
              />
              {formErrors.name && <span className="form-error">⚠ {formErrors.name}</span>}
            </div>
            <div className="form-group">
              <label className="form-label">Description</label>
              <textarea
                className="textarea"
                name="description" value={form.description} onChange={handleFormChange}
                placeholder="Describe the project goals..."
              />
            </div>
            <div className="form-group">
              <label className="form-label">Deadline</label>
              <input
                className="input"
                type="date" name="deadline" value={form.deadline} onChange={handleFormChange}
                min={new Date().toISOString().split('T')[0]}
              />
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={creating}>
              {creating ? <><span className="spinner" /> Creating...</> : '+ Create Project'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
