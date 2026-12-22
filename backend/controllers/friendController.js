import { handleSupabaseError } from '../middleware/authMiddleware.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * GET /api/friends
 * Returns all accepted connections for the current user, with search support.
 */
export const getFriends = async (req, res) => {
  try {
    const userId = req.user.id;
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

    const { data: rows, error } = await req.supabase
      .from('friendships')
      .select(`
        id,
        user_id_1,
        user_id_2,
        created_at,
        user1:profiles!friendships_user_id_1_fkey (id, name, email, avatar, bio, college_name, course, branch, standard, semester, interests, target_career, skill_level),
        user2:profiles!friendships_user_id_2_fkey (id, name, email, avatar, bio, college_name, course, branch, standard, semester, interests, target_career, skill_level)
      `)
      .or(`user_id_1.eq.${userId},user_id_2.eq.${userId}`)
      .order('created_at', { ascending: false });

    if (error) return handleSupabaseError(res, error, 'Failed to load friends');

    // Count files shared by each friend that are accessible to the current user (RLS enforced)
    const { data: accessibleFiles } = await req.supabase
      .from('academic_files')
      .select('id, owner_id')
      .neq('owner_id', userId);

    const fileCountByOwner = {};
    (accessibleFiles || []).forEach((f) => {
      fileCountByOwner[f.owner_id] = (fileCountByOwner[f.owner_id] || 0) + 1;
    });

    let friends = (rows || [])
      .map((row) => {
        const friendProfile = row.user_id_1 === userId ? row.user2 : row.user1;
        if (!friendProfile) return null;
        return {
          friendship_id: row.id,
          connected_at: row.created_at,
          ...friendProfile,
          shared_resources_count: fileCountByOwner[friendProfile.id] || 0
        };
      })
      .filter(Boolean);

    if (q) {
      friends = friends.filter(
        (f) =>
          (f.name || '').toLowerCase().includes(q) ||
          (f.email || '').toLowerCase().includes(q) ||
          (f.college_name || '').toLowerCase().includes(q) ||
          (f.course || '').toLowerCase().includes(q) ||
          (f.branch || '').toLowerCase().includes(q)
      );
    }

    return res.json({ success: true, count: friends.length, data: friends });
  } catch (err) {
    return handleSupabaseError(res, err, 'Failed to load friends');
  }
};

/**
 * GET /api/friends/requests
 * Returns incoming and outgoing pending friend requests.
 */
export const getFriendRequests = async (req, res) => {
  try {
    const userId = req.user.id;

    const [incomingRes, outgoingRes] = await Promise.all([
      req.supabase
        .from('friend_requests')
        .select(`
          id, sender_id, receiver_id, status, message, created_at, updated_at,
          sender:profiles!friend_requests_sender_id_fkey (id, name, avatar, college_name, course, branch, standard, semester, bio)
        `)
        .eq('receiver_id', userId)
        .eq('status', 'pending')
        .order('created_at', { ascending: false }),
      req.supabase
        .from('friend_requests')
        .select(`
          id, sender_id, receiver_id, status, message, created_at, updated_at,
          receiver:profiles!friend_requests_receiver_id_fkey (id, name, avatar, college_name, course, branch, standard, semester, bio)
        `)
        .eq('sender_id', userId)
        .eq('status', 'pending')
        .order('created_at', { ascending: false })
    ]);

    if (incomingRes.error) return handleSupabaseError(res, incomingRes.error, 'Failed to load incoming requests');
    if (outgoingRes.error) return handleSupabaseError(res, outgoingRes.error, 'Failed to load outgoing requests');

    return res.json({
      success: true,
      data: {
        incoming: incomingRes.data || [],
        outgoing: outgoingRes.data || []
      }
    });
  } catch (err) {
    return handleSupabaseError(res, err, 'Failed to load friend requests');
  }
};

/**
 * POST /api/friends/requests
 * Send a friend request to another student (atomic RPC validates duplicates, self-requests & sends notification).
 */
export const sendFriendRequest = async (req, res) => {
  try {
    const { targetUserId, message } = req.body || {};
    if (!targetUserId || !UUID_REGEX.test(targetUserId)) {
      return res.status(400).json({ success: false, message: 'A valid target student ID is required.' });
    }

    const { data, error } = await req.supabase.rpc('send_friend_request', {
      target_user_id: targetUserId,
      req_message: typeof message === 'string' ? message.trim().slice(0, 300) : ''
    });

    if (error) return handleSupabaseError(res, error, 'Could not send friend request');
    return res.status(201).json({
      success: true,
      message: 'Friend request sent!',
      data
    });
  } catch (err) {
    return handleSupabaseError(res, err, 'Could not send friend request');
  }
};

/**
 * POST /api/friends/requests/:id/accept
 */
export const acceptFriendRequest = async (req, res) => {
  try {
    const requestId = req.params.id;
    if (!UUID_REGEX.test(requestId)) {
      return res.status(400).json({ success: false, message: 'Invalid request ID.' });
    }

    const { data, error } = await req.supabase.rpc('accept_friend_request', {
      request_id: requestId
    });

    if (error) return handleSupabaseError(res, error, 'Could not accept friend request');
    return res.json({
      success: true,
      message: 'Friend request accepted! You are now connected.',
      data
    });
  } catch (err) {
    return handleSupabaseError(res, err, 'Could not accept friend request');
  }
};

/**
 * POST /api/friends/requests/:id/reject
 */
export const rejectFriendRequest = async (req, res) => {
  try {
    const requestId = req.params.id;
    if (!UUID_REGEX.test(requestId)) {
      return res.status(400).json({ success: false, message: 'Invalid request ID.' });
    }

    const { data, error } = await req.supabase.rpc('reject_friend_request', {
      request_id: requestId
    });

    if (error) return handleSupabaseError(res, error, 'Could not reject friend request');
    return res.json({
      success: true,
      message: 'Friend request rejected.',
      data
    });
  } catch (err) {
    return handleSupabaseError(res, err, 'Could not reject friend request');
  }
};

/**
 * DELETE /api/friends/requests/:id
 * Allows the sender to cancel their own pending request.
 */
export const cancelFriendRequest = async (req, res) => {
  try {
    const requestId = req.params.id;
    if (!UUID_REGEX.test(requestId)) {
      return res.status(400).json({ success: false, message: 'Invalid request ID.' });
    }

    const { data, error } = await req.supabase
      .from('friend_requests')
      .delete()
      .eq('id', requestId)
      .eq('sender_id', req.user.id)
      .eq('status', 'pending')
      .select('id');

    if (error) return handleSupabaseError(res, error, 'Could not cancel friend request');
    if (!data || data.length === 0) {
      return res.status(404).json({ success: false, message: 'Pending request not found or not authorized.' });
    }
    return res.json({ success: true, message: 'Friend request cancelled.' });
  } catch (err) {
    return handleSupabaseError(res, err, 'Could not cancel friend request');
  }
};

/**
 * DELETE /api/friends/:friendUserId
 * Removes the friendship AND atomically revokes all file shares between both users.
 */
export const removeFriend = async (req, res) => {
  try {
    const friendUserId = req.params.friendUserId;
    if (!UUID_REGEX.test(friendUserId)) {
      return res.status(400).json({ success: false, message: 'Invalid friend user ID.' });
    }

    const { error } = await req.supabase.rpc('remove_friendship', {
      friend_user_id: friendUserId
    });

    if (error) return handleSupabaseError(res, error, 'Could not remove friend');
    return res.json({
      success: true,
      message: 'Connection removed and shared file access immediately revoked.'
    });
  } catch (err) {
    return handleSupabaseError(res, err, 'Could not remove friend');
  }
};
