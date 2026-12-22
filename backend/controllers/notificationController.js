import { handleSupabaseError } from '../middleware/authMiddleware.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * GET /api/notifications
 */
export const getNotifications = async (req, res) => {
  try {
    const userId = req.user.id;
    const { data, error } = await req.supabase
      .from('notifications')
      .select(`
        id, user_id, actor_id, type, title, message, link, metadata, is_read, created_at,
        actor:profiles!notifications_actor_id_fkey (id, name, avatar)
      `)
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) return handleSupabaseError(res, error, 'Failed to load notifications');

    const notifications = data || [];
    const unreadCount = notifications.filter((n) => !n.is_read).length;

    return res.json({
      success: true,
      unreadCount,
      data: notifications
    });
  } catch (err) {
    return handleSupabaseError(res, err, 'Failed to load notifications');
  }
};

/**
 * PATCH /api/notifications/:id/read
 */
export const markNotificationRead = async (req, res) => {
  try {
    const id = req.params.id;
    if (!UUID_REGEX.test(id)) {
      return res.status(400).json({ success: false, message: 'Invalid notification ID.' });
    }

    const { data, error } = await req.supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('id', id)
      .eq('user_id', req.user.id)
      .select('id, is_read')
      .maybeSingle();

    if (error) return handleSupabaseError(res, error);
    if (!data) {
      return res.status(404).json({ success: false, message: 'Notification not found.' });
    }
    return res.json({ success: true, data });
  } catch (err) {
    return handleSupabaseError(res, err, 'Failed to update notification');
  }
};

/**
 * PATCH /api/notifications/read-all
 */
export const markAllNotificationsRead = async (req, res) => {
  try {
    const { error } = await req.supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', req.user.id)
      .eq('is_read', false);

    if (error) return handleSupabaseError(res, error);
    return res.json({ success: true, message: 'All notifications marked as read.' });
  } catch (err) {
    return handleSupabaseError(res, err, 'Failed to mark notifications as read');
  }
};

/**
 * DELETE /api/notifications/:id
 */
export const deleteNotification = async (req, res) => {
  try {
    const id = req.params.id;
    if (!UUID_REGEX.test(id)) {
      return res.status(400).json({ success: false, message: 'Invalid notification ID.' });
    }

    const { error } = await req.supabase
      .from('notifications')
      .delete()
      .eq('id', id)
      .eq('user_id', req.user.id);

    if (error) return handleSupabaseError(res, error);
    return res.json({ success: true, message: 'Notification deleted.' });
  } catch (err) {
    return handleSupabaseError(res, err, 'Failed to delete notification');
  }
};
