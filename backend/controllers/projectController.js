import { handleSupabaseError } from '../middleware/authMiddleware.js';

export const getProjects = async (req, res) => {
  try {
    const userId = req.user.id;
    const { data, error } = await req.supabase
      .from('projects')
      .select('*')
      .eq('owner_id', userId)
      .order('created_at', { ascending: false });

    if (error) return handleSupabaseError(res, error, 'Error fetching research projects');
    return res.json({ success: true, count: (data || []).length, data: data || [] });
  } catch (error) {
    return handleSupabaseError(res, error, 'Error fetching research projects');
  }
};

export const createProject = async (req, res) => {
  try {
    const userId = req.user.id;
    const { title, domain, abstract, status, progress, collaborators } = req.body || {};
    if (!title || !title.trim()) {
      return res.status(400).json({ success: false, message: 'Project title is required.' });
    }

    const { data, error } = await req.supabase
      .from('projects')
      .insert({
        title: title.trim().slice(0, 255),
        domain: (domain || 'Computer Science').trim().slice(0, 100),
        abstract: (abstract || '').trim(),
        status: (status || 'In Progress').trim(),
        progress: Math.max(0, Math.min(100, Number(progress) || 0)),
        collaborators: Array.isArray(collaborators) ? collaborators : [],
        owner_id: userId
      })
      .select('*')
      .single();

    if (error) return handleSupabaseError(res, error, 'Error creating project');
    return res.status(201).json({ success: true, message: 'Research project created!', data });
  } catch (error) {
    return handleSupabaseError(res, error, 'Error creating project');
  }
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const deleteProject = async (req, res) => {
  try {
    const { id } = req.params;
    if (!UUID_REGEX.test(id)) {
      return res.status(400).json({ success: false, message: 'Invalid project ID.' });
    }
    const { error } = await req.supabase
      .from('projects')
      .delete()
      .eq('id', id)
      .eq('owner_id', req.user.id);

    if (error) return handleSupabaseError(res, error, 'Error deleting project');
    return res.json({ success: true, message: 'Project deleted.' });
  } catch (error) {
    return handleSupabaseError(res, error, 'Error deleting project');
  }
};
