import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useAuth } from './AuthContext';
import {
  fetchProjectsAPI,
  createProjectAPI,
  deleteProjectAPI,
  fetchDocumentsAPI,
  uploadDocumentAPI,
  sendAiChatAPI,
  summarizeDocumentAPI,
  fetchNotificationsAPI,
  fetchFriendRequestsAPI
} from '../services/api';

const ResearchContext = createContext();

export const ResearchProvider = ({ children }) => {
  const { user } = useAuth();
  const userId = user?.id;

  const [theme, setTheme] = useState(() => localStorage.getItem('studyhub_theme') || 'dark');
  const [activeTab, setActiveTab] = useState('dashboard');
  const [searchQuery, setSearchQuery] = useState('');
  const [toasts, setToasts] = useState([]);

  // Fixed: DocumentManager previously crashed because these were missing
  const [activeDocumentPreview, setActiveDocumentPreview] = useState(null);

  // Per-user isolated states
  const [projects, setProjects] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [aiChats, setAiChats] = useState([]);

  // Notifications & Friend Requests badge state
  const [notifications, setNotifications] = useState([]);
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState(0);
  const [pendingRequestsCount, setPendingRequestsCount] = useState(0);
  const [migrationWarning, setMigrationWarning] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('studyhub_theme', theme);
  }, [theme]);

  const showToast = useCallback((message, type = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-4), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const refreshNotifications = useCallback(async () => {
    if (!userId) return;
    try {
      const [notifRes, reqRes] = await Promise.all([
        fetchNotificationsAPI(),
        fetchFriendRequestsAPI()
      ]);
      setNotifications(notifRes?.data || []);
      setUnreadNotificationsCount(notifRes?.unreadCount || 0);
      setPendingRequestsCount(reqRes?.data?.incoming?.length || 0);
      setMigrationWarning(false);
    } catch (err) {
      if (err.code === 'MIGRATION_REQUIRED') {
        setMigrationWarning(true);
      }
    }
  }, [userId]);

  useEffect(() => {
    if (!userId) {
      setProjects([]);
      setDocuments([]);
      setAiChats([]);
      setNotifications([]);
      setUnreadNotificationsCount(0);
      setPendingRequestsCount(0);
      return;
    }

    const loadUserData = async () => {
      const [dbProjects, dbDocs] = await Promise.all([
        fetchProjectsAPI(),
        fetchDocumentsAPI()
      ]);
      if (dbProjects) setProjects(dbProjects);
      if (dbDocs) setDocuments(dbDocs);
      refreshNotifications();
    };

    loadUserData();

    // Gentle polling every 45s for incoming friend requests & file share notifications
    const interval = setInterval(refreshNotifications, 45000);
    return () => clearInterval(interval);
  }, [userId, refreshNotifications]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const addNewProject = async (projectData) => {
    const created = await createProjectAPI(projectData);
    if (!created) {
      showToast('Could not save project. Make sure backend & database migration are running.', 'error');
      return null;
    }
    setProjects((prev) => [created, ...prev]);
    showToast('Project created!', 'success');
    return created;
  };

  const removeProject = async (id) => {
    const ok = await deleteProjectAPI(id);
    if (ok) {
      setProjects((prev) => prev.filter((p) => p.id !== id));
      showToast('Project deleted.', 'info');
    } else {
      showToast('Could not delete project.', 'error');
    }
  };

  const uploadNewDocument = async (formData) => {
    try {
      const created = await uploadDocumentAPI(formData);
      if (!created) {
        showToast('Document upload failed. Please try again.', 'error');
        return null;
      }
      setDocuments((prev) => [created, ...prev]);
      showToast('Document uploaded securely!', 'success');
      return created;
    } catch (err) {
      showToast(err.message || 'Document upload failed. Please check file type and backend connection.', 'error');
      return null;
    }
  };

  const saveAiChat = (entry) => {
    if (!entry) return;
    setAiChats((prev) => [entry, ...prev]);
  };

  const sendAiPrompt = async (promptText, category = 'Q&A') => {
    const tempId = 'temp-' + Date.now();
    setAiChats((prev) => [
      { id: tempId, prompt: promptText, response: 'Thinking with AI Assistant...', category, createdAt: new Date().toISOString(), isLoading: true },
      ...prev
    ]);

    const resData = await sendAiChatAPI({ prompt: promptText, category });
    setAiChats((prev) =>
      prev.map((item) =>
        item.id === tempId
          ? resData || {
              id: 'chat-' + Date.now(),
              prompt: promptText,
              response: 'Unable to reach AI service right now. Please try again.',
              category,
              createdAt: new Date().toISOString()
            }
          : item
      )
    );
    showToast(resData ? 'AI response generated!' : 'AI service unavailable.', resData ? 'success' : 'error');
  };

  const summarizeDocumentWithAi = async (doc) => {
    showToast('Summarizing document with AI...', 'info');
    const summary = await summarizeDocumentAPI({
      text: doc.extractedText || doc.description || doc.title,
      title: doc.title
    });

    const finalSummary = summary || `Summary unavailable right now for "${doc.title}".`;
    setDocuments((prev) =>
      prev.map((item) => (item.id === doc.id ? { ...item, summary: finalSummary } : item))
    );
    if (activeDocumentPreview?.id === doc.id) {
      setActiveDocumentPreview((prev) => (prev ? { ...prev, summary: finalSummary } : null));
    }
    showToast(summary ? 'AI summary generated!' : 'Could not generate summary.', summary ? 'success' : 'error');
  };

  return (
    <ResearchContext.Provider
      value={{
        theme,
        toggleTheme,
        activeTab,
        setActiveTab,
        searchQuery,
        setSearchQuery,
        toasts,
        showToast,
        projects,
        addNewProject,
        removeProject,
        documents,
        uploadNewDocument,
        activeDocumentPreview,
        setActiveDocumentPreview,
        aiChats,
        saveAiChat,
        sendAiPrompt,
        summarizeDocumentWithAi,
        notifications,
        setNotifications,
        unreadNotificationsCount,
        setUnreadNotificationsCount,
        pendingRequestsCount,
        setPendingRequestsCount,
        refreshNotifications,
        migrationWarning
      }}
    >
      {children}
    </ResearchContext.Provider>
  );
};

export const useResearch = () => useContext(ResearchContext);
