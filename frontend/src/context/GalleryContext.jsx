import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { useAuth } from './AuthContext';
import {
  fetchImagesFromAPI,
  uploadImageToAPI,
  toggleLikeAPI,
  toggleFavoriteAPI,
  addCommentAPI,
  deleteImageAPI
} from '../services/api';

const GalleryContext = createContext();

export const GalleryProvider = ({ children }) => {
  const { user } = useAuth();

  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sort, setSort] = useState('newest');
  const [viewMode, setViewMode] = useState('masonry'); // 'masonry' | 'grid'
  const [theme, setTheme] = useState('dark');
  const [activeModal, setActiveModal] = useState(null); // 'upload' | 'auth' | null
  const [activeLightboxImage, setActiveLightboxImage] = useState(null);
  const [toasts, setToasts] = useState([]);

  const prevUserIdRef = useRef(null);

  // Set theme attribute on root element
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  // Toast Helper
  const showToast = (message, type = 'info') => {
    const id = Date.now();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  };

  // Clear gallery when user changes (logout or switch)
  useEffect(() => {
    const currentUserId = user?.id || null;
    if (currentUserId !== prevUserIdRef.current) {
      setImages([]);
      setActiveLightboxImage(null);
      prevUserIdRef.current = currentUserId;
    }
  }, [user?.id]);

  // Load Images from API (user-scoped)
  const loadImages = async () => {
    setLoading(true);
    const data = await fetchImagesFromAPI({
      category,
      search: searchQuery,
      sort,
      userId: user?.id
    });
    setImages(data || []);
    setLoading(false);
  };

  useEffect(() => {
    loadImages();
  }, [category, searchQuery, sort, user?.id]);

  // Actions
  const toggleLike = async (id) => {
    setImages((prev) =>
      prev.map((img) => (img.id === id ? { ...img, likes: img.likes + 1 } : img))
    );
    if (activeLightboxImage && activeLightboxImage.id === id) {
      setActiveLightboxImage((prev) => (prev ? { ...prev, likes: prev.likes + 1 } : null));
    }
    await toggleLikeAPI(id);
    showToast('Liked image!', 'success');
  };

  const toggleFavorite = async (id) => {
    let newState = false;
    setImages((prev) =>
      prev.map((img) => {
        if (img.id === id) {
          newState = !img.isFavorite;
          return { ...img, isFavorite: newState };
        }
        return img;
      })
    );
    if (activeLightboxImage && activeLightboxImage.id === id) {
      setActiveLightboxImage((prev) => (prev ? { ...prev, isFavorite: newState } : null));
    }
    await toggleFavoriteAPI(id);
    showToast(newState ? 'Added to Favorites ❤️' : 'Removed from Favorites', 'info');
  };

  const addComment = async (imageId, text) => {
    const authorName = user ? user.name : 'Guest Explorer';
    const newComment = {
      id: 'c-' + Date.now(),
      author: authorName,
      text,
      createdAt: new Date().toISOString()
    };

    setImages((prev) =>
      prev.map((img) =>
        img.id === imageId
          ? { ...img, comments: [...(img.comments || []), newComment] }
          : img
      )
    );

    if (activeLightboxImage && activeLightboxImage.id === imageId) {
      setActiveLightboxImage((prev) =>
        prev ? { ...prev, comments: [...(prev.comments || []), newComment] } : null
      );
    }

    await addCommentAPI(imageId, { author: authorName, text });
    showToast('Comment posted!', 'success');
  };

  const uploadNewImage = async (formData, clientImageObj) => {
    try {
      let created = null;
      try {
        created = await uploadImageToAPI(formData, user?.id);
      } catch (err) {
        console.warn('Backend upload unavailable, using client blob:', err.message);
      }

      const finalObj = created || clientImageObj;
      setImages((prev) => [finalObj, ...prev]);
      setActiveModal(null);
      showToast('Image uploaded successfully! 🎉', 'success');
    } catch (err) {
      showToast(err.message || 'Upload failed', 'error');
    }
  };

  const removeImage = async (id) => {
    setImages((prev) => prev.filter((img) => img.id !== id));
    if (activeLightboxImage && activeLightboxImage.id === id) {
      setActiveLightboxImage(null);
    }
    await deleteImageAPI(id);
    showToast('Image deleted.', 'info');
  };

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  return (
    <GalleryContext.Provider
      value={{
        images,
        loading,
        category,
        setCategory,
        searchQuery,
        setSearchQuery,
        sort,
        setSort,
        viewMode,
        setViewMode,
        theme,
        toggleTheme,
        activeModal,
        setActiveModal,
        activeLightboxImage,
        setActiveLightboxImage,
        toasts,
        showToast,
        user,
        toggleLike,
        toggleFavorite,
        addComment,
        uploadNewImage,
        removeImage
      }}
    >
      {children}
    </GalleryContext.Provider>
  );
};

export const useGallery = () => useContext(GalleryContext);
