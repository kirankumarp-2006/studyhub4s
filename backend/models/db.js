import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import supabase from '../config/supabase.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, '../data');
const RMS_DATA_FILE = path.join(DATA_DIR, 'rms_store.json');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// Minimal initial store — no seed data (new users start with empty dashboards)
const EMPTY_STORE = {
  projects: [],
  documents: [],
  images: [],
  aiChats: []
};

function loadStore() {
  if (!fs.existsSync(RMS_DATA_FILE)) {
    saveStore(EMPTY_STORE);
    return EMPTY_STORE;
  }
  try {
    const raw = fs.readFileSync(RMS_DATA_FILE, 'utf-8');
    return JSON.parse(raw);
  } catch (e) {
    saveStore(EMPTY_STORE);
    return EMPTY_STORE;
  }
}

function saveStore(data) {
  fs.writeFileSync(RMS_DATA_FILE, JSON.stringify(data, null, 2), 'utf-8');
}

export const DB = {
  // ─── Images ──────────────────────────────────────────────────────────────────
  async getImages({ category, search, sort, userId } = {}) {
    let images = loadStore().images || [];

    // Filter by user if provided
    if (userId) {
      images = images.filter(img => img.userId === userId);
    }

    if (category && category !== 'All') {
      images = images.filter(img => img.category === category);
    }

    if (search) {
      const q = search.toLowerCase();
      images = images.filter(img => img.title.toLowerCase().includes(q));
    }

    return images;
  },

  async addImage(imageData, userId) {
    const image = {
      id: 'img-' + Date.now(),
      ...imageData,
      userId: userId || null,
      likes: 0,
      liked: false,
      favorite: false,
      comments: [],
      createdAt: new Date().toISOString()
    };

    const store = loadStore();
    if (!store.images) store.images = [];
    store.images.unshift(image);
    saveStore(store);
    return image;
  },

  // ─── Projects ────────────────────────────────────────────────────────────────
  async getProjects(userId) {
    if (supabase && userId) {
      try {
        const { data, error } = await supabase
          .from('projects')
          .select('*')
          .eq('owner_id', userId);
        if (!error && data) return data;
      } catch (e) {
        console.warn('Supabase getProjects error:', e.message);
      }
    }

    // JSON fallback — filter by ownerId
    const projects = loadStore().projects || [];
    return userId ? projects.filter(p => p.ownerId === userId) : [];
  },

  async addProject(projectData, userId) {
    const newProj = {
      id: 'proj-' + Date.now(),
      title: projectData.title,
      domain: projectData.domain || 'General Science',
      abstract: projectData.abstract || '',
      status: projectData.status || 'Draft',
      progress: projectData.progress || 0,
      collaborators: projectData.collaborators || [],
      ownerId: userId || null,
      owner_id: userId || null, // Supabase column name
      createdAt: new Date().toISOString()
    };

    if (supabase && userId) {
      try {
        await supabase.from('projects').insert([newProj]);
      } catch (e) {
        console.warn('Supabase addProject error:', e.message);
      }
    }

    const store = loadStore();
    if (!store.projects) store.projects = [];
    store.projects.unshift(newProj);
    saveStore(store);
    return newProj;
  },

  // ─── Image Interactions ───────────────────────────────────────────────────────
  async toggleLike(id) {
    const store = loadStore();
    const image = store.images.find(img => img.id === id);
    if (!image) return null;
    image.liked = !image.liked;
    image.likes += image.liked ? 1 : -1;
    saveStore(store);
    return image;
  },

  async toggleFavorite(id) {
    const store = loadStore();
    const image = store.images.find(img => img.id === id);
    if (!image) return null;
    image.favorite = !image.favorite;
    saveStore(store);
    return image;
  },

  async addComment(id, commentData) {
    const store = loadStore();
    const image = store.images.find(img => img.id === id);
    if (!image) return null;
    image.comments.push({
      id: Date.now().toString(),
      author: commentData.author || 'Anonymous',
      text: commentData.text,
      createdAt: new Date().toISOString()
    });
    saveStore(store);
    return image.comments.at(-1);
  },

  async deleteImage(id) {
    const store = loadStore();
    store.images = store.images.filter(img => img.id !== id);
    saveStore(store);
  },

  // ─── Documents ───────────────────────────────────────────────────────────────
  async getDocuments(userId) {
    if (supabase && userId) {
      try {
        const { data, error } = await supabase
          .from('documents')
          .select('*')
          .eq('user_id', userId);
        if (!error && data) return data;
      } catch (e) {
        console.warn('Supabase getDocuments error:', e.message);
      }
    }

    // JSON fallback — filter by userId
    const documents = loadStore().documents || [];
    return userId ? documents.filter(d => d.userId === userId) : [];
  },

  async addDocument(docData, userId) {
    const newDoc = {
      id: 'doc-' + Date.now(),
      projectId: docData.projectId || null,
      title: docData.title,
      fileUrl: docData.fileUrl,
      fileType: docData.fileType || 'pdf',
      fileSize: docData.fileSize || '1.2 MB',
      summary: docData.summary || '',
      extractedText: docData.extractedText || '',
      uploader: docData.uploader || 'Researcher',
      userId: userId || null,
      user_id: userId || null, // Supabase column name
      createdAt: new Date().toISOString()
    };

    if (supabase && userId) {
      try {
        await supabase.from('documents').insert([newDoc]);
      } catch (e) {
        console.warn('Supabase addDocument error:', e.message);
      }
    }

    const store = loadStore();
    if (!store.documents) store.documents = [];
    store.documents.unshift(newDoc);
    saveStore(store);
    return newDoc;
  },

  // ─── AI Chats ─────────────────────────────────────────────────────────────────
  async getAiChats(userId) {
    const chats = loadStore().aiChats || [];
    return userId ? chats.filter(c => c.userId === userId) : [];
  },

  async addAiChat(prompt, response, category = 'Q&A', userId = null) {
    const chat = {
      id: 'chat-' + Date.now(),
      prompt,
      response,
      category,
      userId,
      createdAt: new Date().toISOString()
    };

    const store = loadStore();
    if (!store.aiChats) store.aiChats = [];
    store.aiChats.unshift(chat);
    saveStore(store);
    return chat;
  },

  // ─── User Profile ─────────────────────────────────────────────────────────────
  async getUser() {
    return loadStore().user || null;
  },

  async updateUser(userData) {
    const store = loadStore();
    store.user = { ...store.user, ...userData };
    saveStore(store);
    return store.user;
  }
};
