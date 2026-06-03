import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { projects as projectsApi, tasks as tasksApi } from '../services/api';
import HealthScoreGauge from '../components/HealthScoreGauge';
import ActivityFeed from '../components/ActivityFeed';
import Modal from '../components/Modal';
import AIAnalysisPanel from '../components/AIAnalysisPanel';

function getInitials(name = '') {
  return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2) || '?';
}

function timeAgo(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

function formatDate(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

const STATUS_COLS = ['To Do', 'In Progress', 'Done', 'Overdue'];
const STATUS_COLORS = {
  'To Do':       { bg: 'rgba(139,148,158,0.12)', border: '#8b949e', text: '#8b949e' },
  'In Progress': { bg: 'rgba(59,130,246,0.12)',  border: '#3b82f6', text: '#3b82f6' },
  'Done':        { bg: 'rgba(34,197,94,0.12)',   border: '#22c55e', text: '#22c55e' },
  'Overdue':     { bg: 'rgba(239,68,68,0.12)',   border: '#ef4444', text: '#ef4444' },
};

export default function ProjectDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [project, setProject]   = useState(null);
  const [members, setMembers]   = useState([]);
  const [taskList, setTaskList] = useState([]);
  const [activity, setActivity] = useState([]);
  const [loading, setLoading]   = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [userRole, setUserRole]  = useState('Member');

  // Modals
  const [showAddMember, setShowAddMember]   = useState(false);
  const [showAddTask, setShowAddTask]       = useState(false);
  const [showEditTask, setShowEditTask]     = useState(false);
  const [showEditProject, setShowEditProject] = useState(false);
  const [selectedTask, setSelectedTask]     = useState(null);

  // Forms
  const [memberForm, setMemberForm] = useState({ email: '', role: 'Member' });
  const [taskForm, setTaskForm]     = useState({ title: '', description: '', assigned_to: '', due_date: '', status: 'To Do' });
  const [projForm, setProjForm]     = useState({ name: '', description: '', deadline: '' });
  const [formErr, setFormErr]       = useState('');
  const [saving, setSaving]         = useState(false);

  const fetchAll = useCallback(async () => {
    try {
      setLoading(true);
      const [projRes, membersRes, tasksRes, actRes] = await Promise.all([
        projectsApi.getById(id),
        projectsApi.getMembers(id),
        tasksApi.getByProject(id),
        projectsApi.getActivity(id),
      ]);
      const proj    = projRes.data?.data    || projRes.data;
      const mems    = membersRes.data?.data || membersRes.data?.members || membersRes.data || [];
      const tks     = tasksRes.data?.data   || tasksRes.data?.tasks    || tasksRes.data   || [];
      const acts    = actRes.data?.data     || actRes.data?.activity   || actRes.data     || [];

      setProject(proj);
      setMembers(Array.isArray(mems) ? mems : []);
      setTaskList(Array.isArray(tks)  ? tks  : []);
      setActivity(Array.isArray(acts) ? acts : []);

      const me = (Array.isArray(mems) ? mems : []).find(m => m.user_id === user?.user_id);
      setUserRole(me?.role || 'Member');
      setProjForm({ name: proj?.name || '', description: proj?.description || '', deadline: proj?.deadline?.slice(0, 10) || '' });
    } catch {
      navigate('/projects');
    } finally {
      setLoading(false);
    }
  }, [id, user, navigate]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // ── Handlers ──────────────────────────────────────────────────────────────────
  const handleAddMember = async (e) => {
    e.preventDefault(); setFormErr(''); setSaving(true);
    try {
      await projectsApi.addMember(id, memberForm);
      setShowAddMember(false);
      setMemberForm({ email: '', role: 'Member' });
      fetchAll();
    } catch (err) {
      setFormErr(err.response?.data?.message || 'Failed to add member.');
    } finally { setSaving(false); }
  };

  const handleRemoveMember = async (userId) => {
    if (!window.confirm('Remove this member?')) return;
    try {
      await projectsApi.removeMember(id, userId);
      fetchAll();
    } catch { /* silent */ }
  };

  const handleCreateTask = async (e) => {
    e.preventDefault(); setFormErr(''); setSaving(true);
    try {
      await tasksApi.create(id, taskForm);
      setShowAddTask(false);
      setTaskForm({ title: '', description: '', assigned_to: '', due_date: '', status: 'To Do' });
      fetchAll();
    } catch (err) {
      setFormErr(err.response?.data?.message || 'Failed to create task.');
    } finally { setSaving(false); }
  };

  const handleUpdateTask = async (e) => {
    e.preventDefault(); setFormErr(''); setSaving(true);
    try {
      await tasksApi.update(selectedTask.task_id, taskForm);
      setShowEditTask(false);
      setSelectedTask(null);
      fetchAll();
    } catch (err) {
      setFormErr(err.response?.data?.message || 'Failed to update task.');
    } finally { setSaving(false); }
  };

  const handleDeleteTask = async (taskId) => {
    if (!window.confirm('Delete this task?')) return;
    try {
      await tasksApi.delete(taskId);
      fetchAll();
    } catch { /* silent */ }
  };

  const handleUpdateProject = async (e) => {
    e.preventDefault(); setFormErr(''); setSaving(true);
    try {
      await projectsApi.update(id, { ...projForm, deadline: new Date(projForm.deadline).toISOString() });
      setShowEditProject(false);
      fetchAll();
    } catch (err) {
      setFormErr(err.response?.data?.message || 'Failed to update project.');
    } finally { setSaving(false); }
  };

  const handleDeleteProject = async () => {
    if (!window.confirm(`Delete project "${project?.name}"? This cannot be undone.`)) return;
    try {
      await projectsApi.delete(id);
      navigate('/projects');
    } catch { /* silent */ }
  };

  const openEditTask = (task) => {
    setSelectedTask(task);
    setTaskForm({
      title: task.title,
      description: task.description || '',
      assigned_to: task.assigned_to || '',
      due_date: task.due_date?.slice(0, 10) || '',
      status: task.status,
    });
    setFormErr('');
    setShowEditTask(true);
  };

  // ── Render helpers ─────────────────────────────────────────────────────────
  const isLeader = userRole === 'Leader';
  const score    = project?.health_score ?? 100;
  const riskLevel = score >= 80 ? 'Healthy' : score >= 60 ? 'At Risk' : 'Critical';
  const riskColor = score >= 80 ? 'var(--success)' : score >= 60 ? 'var(--warning)' : 'var(--danger)';
  const doneCount = taskList.filter(t => t.status === 'Done').length;
  const progress  = taskList.length ? Math.round((doneCount / taskList.length) * 100) : 0;

  if (loading) return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 300 }}>
      <div className="spinner spinner-lg" />
    </div>
  );

  if (!project) return null;

  const TABS = [
    { id: 'overview',  label: '📋 Overview' },
    { id: 'tasks',     label: `✅ Tasks (${taskList.length})` },
    { id: 'activity',  label: '📜 Activity' },
    { id: 'ai',        label: '🤖 AI Analysis' },
  ];

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto', animation: 'fadeIn 0.4s ease' }}>
      {/* Project Header */}
      <div className="glass-card" style={{ marginBottom: 24, padding: '24px 28px' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
              <h2 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text-primary)' }}>{project.name}</h2>
              <span className={`badge badge-${riskLevel.toLowerCase().replace(' ', '-')}`}>{riskLevel}</span>
            </div>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginBottom: 12 }}>
              {project.description || 'No description'}
            </p>
            <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
                📅 Deadline: <strong style={{ color: 'var(--text-secondary)' }}>{formatDate(project.deadline)}</strong>
              </span>
              <span style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
                👥 {members.length} member{members.length !== 1 ? 's' : ''}
              </span>
              <span style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
                🏷️ Your role: <strong style={{ color: isLeader ? 'var(--accent)' : 'var(--text-secondary)' }}>{userRole}</strong>
              </span>
            </div>
          </div>
          {isLeader && (
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn btn-secondary" style={{ fontSize: '0.8125rem' }} onClick={() => { setFormErr(''); setShowEditProject(true); }}>
                ✏️ Edit
              </button>
              <button className="btn btn-danger" style={{ fontSize: '0.8125rem' }} onClick={handleDeleteProject}>
                🗑️ Delete
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 4, marginBottom: 24, borderBottom: '1px solid var(--border)', paddingBottom: 0 }}>
        {TABS.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            style={{
              padding: '10px 20px',
              fontSize: '0.875rem',
              fontWeight: 500,
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: activeTab === tab.id ? 'var(--accent)' : 'var(--text-secondary)',
              borderBottom: activeTab === tab.id ? '2px solid var(--accent)' : '2px solid transparent',
              transition: 'var(--transition)',
              marginBottom: -1,
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ── TAB: OVERVIEW ────────────────────────────────────────────────────── */}
      {activeTab === 'overview' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
          {/* Health Score Card */}
          <div className="glass-card" style={{ padding: 28, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20 }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text-primary)', alignSelf: 'flex-start' }}>Health Score</h3>
            <HealthScoreGauge score={score} size={160} />
            {/* Breakdown */}
            <div style={{ width: '100%' }}>
              <div style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', marginBottom: 12, fontWeight: 600 }}>Score Breakdown</div>
              {[
                { label: 'Task Progress', value: `${progress}%`, ok: progress > 50 },
                { label: 'Overdue Tasks', value: taskList.filter(t => t.status === 'Overdue').length, ok: taskList.filter(t => t.status === 'Overdue').length === 0 },
                { label: 'Total Tasks', value: taskList.length, ok: true },
                { label: 'Completed', value: doneCount, ok: true },
              ].map(item => (
                <div key={item.label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{item.label}</span>
                  <span style={{ fontSize: '0.875rem', fontWeight: 600, color: item.ok ? 'var(--success)' : 'var(--danger)' }}>{item.value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Members Card */}
          <div className="glass-card" style={{ padding: 28 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h3 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text-primary)' }}>Members ({members.length})</h3>
              {isLeader && (
                <button className="btn btn-primary" style={{ fontSize: '0.75rem', padding: '6px 12px' }} onClick={() => { setFormErr(''); setShowAddMember(true); }}>
                  + Add Member
                </button>
              )}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {members.map(member => (
                <div key={member.user_id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 12px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius-sm)' }}>
                  <div style={{ width: 36, height: 36, borderRadius: '50%', background: member.role === 'Leader' ? 'var(--accent-gradient)' : 'linear-gradient(135deg,#374151,#4b5563)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', fontWeight: 700, color: '#fff', flexShrink: 0 }}>
                    {getInitials(member.username || member.email)}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--text-primary)' }}>{member.username}</div>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{member.email}</div>
                  </div>
                  <span style={{ fontSize: '0.7rem', padding: '3px 8px', borderRadius: 'var(--radius-sm)', fontWeight: 600, background: member.role === 'Leader' ? 'rgba(124,58,237,0.15)' : 'var(--bg-primary)', color: member.role === 'Leader' ? 'var(--accent)' : 'var(--text-muted)', border: `1px solid ${member.role === 'Leader' ? 'rgba(124,58,237,0.3)' : 'var(--border)'}` }}>
                    {member.role}
                  </span>
                  {isLeader && member.user_id !== user?.user_id && (
                    <button onClick={() => handleRemoveMember(member.user_id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--danger)', fontSize: '1rem', padding: '2px 4px' }} title="Remove">✕</button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── TAB: TASKS (Kanban) ───────────────────────────────────────────────── */}
      {activeTab === 'tasks' && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
            <button className="btn btn-primary" onClick={() => { setTaskForm({ title: '', description: '', assigned_to: '', due_date: '', status: 'To Do' }); setFormErr(''); setShowAddTask(true); }}>
              + New Task
            </button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 16, overflowX: 'auto' }}>
            {STATUS_COLS.map(col => {
              const colTasks = taskList.filter(t => t.status === col);
              const colStyle = STATUS_COLORS[col];
              return (
                <div key={col} style={{ minWidth: 220 }}>
                  {/* Column Header */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', background: colStyle.bg, borderRadius: 'var(--radius-md)', border: `1px solid ${colStyle.border}22`, marginBottom: 10 }}>
                    <span style={{ fontSize: '0.8125rem', fontWeight: 700, color: colStyle.text }}>{col}</span>
                    <span style={{ fontSize: '0.75rem', background: colStyle.border + '22', color: colStyle.text, borderRadius: 10, padding: '2px 8px', fontWeight: 700 }}>{colTasks.length}</span>
                  </div>
                  {/* Task Cards */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {colTasks.map(task => (
                      <div
                        key={task.task_id}
                        className="glass-card"
                        onClick={() => openEditTask(task)}
                        style={{ padding: '14px 16px', cursor: 'pointer', borderLeft: `3px solid ${colStyle.border}`, transition: 'var(--transition)', animation: 'slideUp 0.3s ease' }}
                      >
                        <div style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: 8, lineHeight: 1.4 }}>{task.title}</div>
                        {task.description && (
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: 8, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{task.description}</div>
                        )}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          {task.assigned_username ? (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                              <div style={{ width: 22, height: 22, borderRadius: '50%', background: 'var(--accent-gradient)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.6rem', fontWeight: 700, color: '#fff' }}>
                                {getInitials(task.assigned_username)}
                              </div>
                              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{task.assigned_username}</span>
                            </div>
                          ) : <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Unassigned</span>}
                          <span style={{ fontSize: '0.7rem', color: new Date(task.due_date) < new Date() && task.status !== 'Done' ? 'var(--danger)' : 'var(--text-muted)' }}>
                            📅 {formatDate(task.due_date)}
                          </span>
                        </div>
                      </div>
                    ))}
                    {colTasks.length === 0 && (
                      <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.75rem', border: '1px dashed var(--border)', borderRadius: 'var(--radius-md)' }}>
                        No tasks
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── TAB: ACTIVITY ────────────────────────────────────────────────────── */}
      {activeTab === 'activity' && (
        <div className="glass-card" style={{ padding: 28 }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: 20 }}>Recent Activity</h3>
          <ActivityFeed items={activity} />
        </div>
      )}

      {/* ── TAB: AI ANALYSIS ──────────────────────────────────────────────────── */}
      {activeTab === 'ai' && (
        <AIAnalysisPanel projectId={id} />
      )}

      {/* ── MODALS ─────────────────────────────────────────────────────────── */}

      {/* Add Member Modal */}
      <Modal isOpen={showAddMember} onClose={() => setShowAddMember(false)} title="Add Member">
        <form onSubmit={handleAddMember}>
          {formErr && <div style={{ color: 'var(--danger)', fontSize: '0.8125rem', marginBottom: 12, padding: '10px', background: 'rgba(239,68,68,0.1)', borderRadius: 8 }}>{formErr}</div>}
          <div className="form-group">
            <label className="form-label">Email address</label>
            <input className="input" type="email" required placeholder="member@email.com" value={memberForm.email} onChange={e => setMemberForm(p => ({ ...p, email: e.target.value }))} />
          </div>
          <div className="form-group">
            <label className="form-label">Role</label>
            <select className="input" value={memberForm.role} onChange={e => setMemberForm(p => ({ ...p, role: e.target.value }))}>
              <option value="Member">Member</option>
              <option value="Leader">Leader</option>
            </select>
          </div>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 20 }}>
            <button type="button" className="btn btn-ghost" onClick={() => setShowAddMember(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Adding...' : 'Add Member'}</button>
          </div>
        </form>
      </Modal>

      {/* Add Task Modal */}
      <Modal isOpen={showAddTask} onClose={() => setShowAddTask(false)} title="Create Task">
        <form onSubmit={handleCreateTask}>
          {formErr && <div style={{ color: 'var(--danger)', fontSize: '0.8125rem', marginBottom: 12, padding: '10px', background: 'rgba(239,68,68,0.1)', borderRadius: 8 }}>{formErr}</div>}
          <div className="form-group">
            <label className="form-label">Title *</label>
            <input className="input" required placeholder="Task title" value={taskForm.title} onChange={e => setTaskForm(p => ({ ...p, title: e.target.value }))} />
          </div>
          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea className="textarea" rows={3} placeholder="Task description..." value={taskForm.description} onChange={e => setTaskForm(p => ({ ...p, description: e.target.value }))} />
          </div>
          <div className="form-group">
            <label className="form-label">Assign to</label>
            <select className="input" value={taskForm.assigned_to} onChange={e => setTaskForm(p => ({ ...p, assigned_to: e.target.value }))}>
              <option value="">Unassigned</option>
              {members.map(m => <option key={m.user_id} value={m.user_id}>{m.username} ({m.role})</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Due date *</label>
            <input className="input" type="date" required value={taskForm.due_date} onChange={e => setTaskForm(p => ({ ...p, due_date: e.target.value }))} />
          </div>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 20 }}>
            <button type="button" className="btn btn-ghost" onClick={() => setShowAddTask(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Creating...' : 'Create Task'}</button>
          </div>
        </form>
      </Modal>

      {/* Edit Task Modal */}
      <Modal isOpen={showEditTask} onClose={() => setShowEditTask(false)} title="Edit Task">
        <form onSubmit={handleUpdateTask}>
          {formErr && <div style={{ color: 'var(--danger)', fontSize: '0.8125rem', marginBottom: 12, padding: '10px', background: 'rgba(239,68,68,0.1)', borderRadius: 8 }}>{formErr}</div>}
          <div className="form-group">
            <label className="form-label">Title *</label>
            <input className="input" required value={taskForm.title} onChange={e => setTaskForm(p => ({ ...p, title: e.target.value }))} />
          </div>
          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea className="textarea" rows={3} value={taskForm.description} onChange={e => setTaskForm(p => ({ ...p, description: e.target.value }))} />
          </div>
          <div className="form-group">
            <label className="form-label">Status</label>
            <select className="input" value={taskForm.status} onChange={e => setTaskForm(p => ({ ...p, status: e.target.value }))}>
              {STATUS_COLS.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Assign to</label>
            <select className="input" value={taskForm.assigned_to} onChange={e => setTaskForm(p => ({ ...p, assigned_to: e.target.value }))}>
              <option value="">Unassigned</option>
              {members.map(m => <option key={m.user_id} value={m.user_id}>{m.username} ({m.role})</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Due date</label>
            <input className="input" type="date" value={taskForm.due_date} onChange={e => setTaskForm(p => ({ ...p, due_date: e.target.value }))} />
          </div>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'space-between', marginTop: 20 }}>
            <button type="button" className="btn btn-danger" style={{ fontSize: '0.8125rem' }} onClick={() => { setShowEditTask(false); handleDeleteTask(selectedTask?.task_id); }}>Delete</button>
            <div style={{ display: 'flex', gap: 10 }}>
              <button type="button" className="btn btn-ghost" onClick={() => setShowEditTask(false)}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save Changes'}</button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Edit Project Modal */}
      <Modal isOpen={showEditProject} onClose={() => setShowEditProject(false)} title="Edit Project">
        <form onSubmit={handleUpdateProject}>
          {formErr && <div style={{ color: 'var(--danger)', fontSize: '0.8125rem', marginBottom: 12, padding: '10px', background: 'rgba(239,68,68,0.1)', borderRadius: 8 }}>{formErr}</div>}
          <div className="form-group">
            <label className="form-label">Project Name *</label>
            <input className="input" required value={projForm.name} onChange={e => setProjForm(p => ({ ...p, name: e.target.value }))} />
          </div>
          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea className="textarea" rows={3} value={projForm.description} onChange={e => setProjForm(p => ({ ...p, description: e.target.value }))} />
          </div>
          <div className="form-group">
            <label className="form-label">Deadline *</label>
            <input className="input" type="date" required value={projForm.deadline} onChange={e => setProjForm(p => ({ ...p, deadline: e.target.value }))} />
          </div>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 20 }}>
            <button type="button" className="btn btn-ghost" onClick={() => setShowEditProject(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save Changes'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
