import React, { useState } from 'react';
import { useResearch } from '../../context/ResearchContext';
import { GitHubProjects } from './GitHubProjects';
import { ModalPortal } from '../Common/ModalPortal';
import {
  FolderKanban, Plus, Users, Trash2, X, Code2
} from 'lucide-react';

const DOMAINS = ['All', 'Computer Science', 'Data Structures & Algorithms', 'Artificial Intelligence', 'Cybersecurity', 'Web Development'];
const STATUSES = ['Draft', 'In Progress', 'Peer Review', 'Published'];

export const ProjectsManager = () => {
  const { projects, addNewProject, removeProject } = useResearch();

  const [activeTab, setActiveTab] = useState('projects'); // 'projects' | 'github'
  const [selectedDomain, setSelectedDomain] = useState('All');
  const [showCreateModal, setShowCreateModal] = useState(false);

  const [title, setTitle] = useState('');
  const [domain, setDomain] = useState('Computer Science');
  const [abstract, setAbstract] = useState('');
  const [status, setStatus] = useState('In Progress');
  const [collaboratorsInput, setCollaboratorsInput] = useState('');

  const filteredProjects = projects.filter(p => {
    if (selectedDomain !== 'All' && p.domain !== selectedDomain) return false;
    return true;
  });

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;

    const collabs = collaboratorsInput.split(',').map(c => c.trim()).filter(Boolean);

    const created = await addNewProject({
      title: title.trim(),
      domain,
      abstract: abstract.trim(),
      status,
      progress: status === 'Published' ? 100 : (status === 'Peer Review' ? 85 : 30),
      collaborators: collabs.length > 0 ? collabs : ['Student']
    });

    if (created) {
      setTitle('');
      setAbstract('');
      setCollaboratorsInput('');
      setShowCreateModal(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

      {/* Main Sub-Nav: Local Study Projects vs GitHub Repositories */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div style={{ display: 'flex', background: 'rgba(255,255,255,0.04)', border: '1px solid var(--border)', borderRadius: '14px', padding: '4px', gap: '4px' }}>
          <button
            type="button"
            onClick={() => setActiveTab('projects')}
            style={{
              padding: '0.6rem 1.2rem', borderRadius: '10px', border: 'none',
              fontWeight: 700, fontSize: '0.88rem', cursor: 'pointer',
              background: activeTab === 'projects' ? 'var(--red)' : 'transparent',
              color: activeTab === 'projects' ? '#fff' : 'var(--text-2)',
              transition: 'all 0.2s'
            }}
          >
            <FolderKanban size={16} style={{ display: 'inline', marginRight: '0.4rem', verticalAlign: 'middle' }} />
            Study Projects ({projects.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('github')}
            style={{
              padding: '0.6rem 1.2rem', borderRadius: '10px', border: 'none',
              fontWeight: 700, fontSize: '0.88rem', cursor: 'pointer',
              background: activeTab === 'github' ? '#24292e' : 'transparent',
              color: activeTab === 'github' ? '#fff' : 'var(--text-2)',
              transition: 'all 0.2s', border: activeTab === 'github' ? '1px solid rgba(255,255,255,0.2)' : 'none'
            }}
          >
            <Code2 size={16} style={{ display: 'inline', marginRight: '0.4rem', verticalAlign: 'middle' }} />
            GitHub Repositories
          </button>
        </div>

        {activeTab === 'projects' && (
          <button
            type="button"
            className="pinterest-btn"
            onClick={() => setShowCreateModal(true)}
            style={{ borderRadius: '12px' }}
          >
            <Plus size={18} />
            <span>New Research Project</span>
          </button>
        )}
      </div>

      {/* View 1: GitHub Repositories Integration */}
      {activeTab === 'github' && <GitHubProjects />}

      {/* View 2: Local Study Projects Manager */}
      {activeTab === 'projects' && (
        <>
          {/* Domain Filter Pills */}
          <div style={{ display: 'flex', gap: '0.5rem', overflowX: 'auto', paddingBottom: '0.2rem' }}>
            {DOMAINS.map(d => (
              <button
                key={d}
                type="button"
                className={`category-pill ${selectedDomain === d ? 'active' : ''}`}
                onClick={() => setSelectedDomain(d)}
                style={{ fontSize: '0.82rem', padding: '0.45rem 1rem' }}
              >
                {d}
              </button>
            ))}
          </div>

          {/* Projects Grid */}
          {filteredProjects.length === 0 ? (
            <div className="glass-panel" style={{ padding: '3.5rem 2rem', textAlign: 'center', borderRadius: '24px' }}>
              <FolderKanban size={48} color="var(--red)" style={{ opacity: 0.6, marginBottom: '1rem' }} />
              <h3 style={{ fontSize: '1.2rem', fontWeight: 800, fontFamily: "'Outfit', sans-serif" }}>No Study Projects Found</h3>
              <p style={{ color: 'var(--text-3)', fontSize: '0.88rem', maxWidth: '340px', margin: '0.5rem auto 1.5rem', lineHeight: 1.6 }}>
                Create your first project or connect GitHub to automatically import your coding repositories.
              </p>
              <button
                type="button"
                className="pinterest-btn"
                onClick={() => setShowCreateModal(true)}
                style={{ borderRadius: '12px' }}
              >
                <Plus size={18} /> Create First Project
              </button>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.25rem' }}>
              {filteredProjects.map(proj => (
                <div
                  key={proj.id}
                  className="glass-panel"
                  style={{
                    padding: '1.5rem',
                    borderRadius: '20px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    position: 'relative'
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem' }}>
                      <span
                        style={{
                          fontSize: '0.72rem',
                          padding: '0.2rem 0.6rem',
                          borderRadius: '99px',
                          background: proj.status === 'Published' ? 'rgba(16, 185, 129, 0.15)' : 'var(--red-light)',
                          color: proj.status === 'Published' ? '#10b981' : 'var(--red)',
                          fontWeight: 700
                        }}
                      >
                        {proj.status}
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <span style={{ fontSize: '0.78rem', color: 'var(--text-3)', fontWeight: 600 }}>
                          {proj.domain}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeProject(proj.id)}
                          title="Delete project"
                          style={{ background: 'none', border: 'none', color: 'var(--error)', cursor: 'pointer', padding: '2px', display: 'flex' }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    <h3 style={{ fontSize: '1.1rem', fontWeight: 800, marginBottom: '0.5rem', lineHeight: 1.3 }}>
                      {proj.title}
                    </h3>

                    <p style={{ fontSize: '0.84rem', color: 'var(--text-2)', lineHeight: 1.5, marginBottom: '1rem' }}>
                      {proj.abstract ? (proj.abstract.length > 120 ? proj.abstract.slice(0, 120) + '...' : proj.abstract) : 'No abstract provided.'}
                    </p>
                  </div>

                  <div>
                    {proj.collaborators && proj.collaborators.length > 0 && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.78rem', color: 'var(--text-3)', marginBottom: '1rem' }}>
                        <Users size={14} />
                        <span>{proj.collaborators.join(', ')}</span>
                      </div>
                    )}

                    <div style={{ marginBottom: '0.75rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.3rem' }}>
                        <span>Progress</span>
                        <span>{proj.progress}%</span>
                      </div>
                      <div style={{ width: '100%', height: '7px', background: 'rgba(255,255,255,0.08)', borderRadius: '99px', overflow: 'hidden' }}>
                        <div
                          style={{
                            width: `${proj.progress}%`,
                            height: '100%',
                            background: proj.progress === 100 ? '#10b981' : 'linear-gradient(90deg, #8055F6, #25C8F5)',
                            borderRadius: '99px'
                          }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* New Project Modal */}
      {showCreateModal && (
        <ModalPortal>
        <div className="modal-backdrop" onClick={() => setShowCreateModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ borderRadius: '24px' }}>
            <div className="modal-header">
              <h2 className="modal-title font-heading" style={{ fontSize: '1.25rem' }}>Create Research Project</h2>
              <button className="close-btn" onClick={() => setShowCreateModal(false)}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="modal-body">
              <div className="form-group">
                <label className="form-label">Project Title</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Deep Learning in Autonomous Navigation"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Research Domain</label>
                <select
                  className="form-select"
                  value={domain}
                  onChange={(e) => setDomain(e.target.value)}
                  style={{ backgroundColor: '#1c2030', color: '#f8fafc' }}
                >
                  {DOMAINS.filter(d => d !== 'All').map(d => (
                    <option key={d} value={d} style={{ backgroundColor: '#1c2030' }}>{d}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Abstract / Objective</label>
                <textarea
                  className="form-textarea"
                  rows={4}
                  placeholder="Brief summary of research goals..."
                  value={abstract}
                  onChange={(e) => setAbstract(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Project Status</label>
                <select
                  className="form-select"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  style={{ backgroundColor: '#1c2030', color: '#f8fafc' }}
                >
                  {STATUSES.map(s => (
                    <option key={s} value={s} style={{ backgroundColor: '#1c2030' }}>{s}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Collaborators (comma separated)</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Dr. Smith, Sarah Lin, Prof. Chen"
                  value={collaboratorsInput}
                  onChange={(e) => setCollaboratorsInput(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.5rem' }}>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  style={{ padding: '0.65rem 1.4rem', borderRadius: '12px', background: 'rgba(255,255,255,0.08)', border: '1px solid var(--border)', color: 'var(--text-1)', cursor: 'pointer' }}
                >
                  Cancel
                </button>
                <button type="submit" className="pinterest-btn" style={{ borderRadius: '12px' }}>
                  <Plus size={18} /> Create Project
                </button>
              </div>
            </form>
          </div>
        </div>
        </ModalPortal>
      )}
    </div>
  );
};
