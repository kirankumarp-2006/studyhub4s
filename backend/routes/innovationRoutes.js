import express from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import {
  getStudyVerse, setWeeklyGoal,
  getRooms, createRoom, inviteToRoom, joinRoom, leaveRoom, updateRoom, addRoomResource, deleteRoom,
  getRoadmaps, createRoadmap, deleteRoadmap, addRoadmapTopic, toggleRoadmapTopic, deleteRoadmapTopic,
  getExamPrepAnalytics, generatePracticeQuiz, submitQuizAttempt,
  getCampusHubResources, toggleResourceBookmark, submitResourceReview, reportResource
} from '../controllers/innovationController.js';

const router = express.Router();
router.use(requireAuth);

// StudyVerse
router.get('/studyverse', getStudyVerse);
router.put('/studyverse/weekly-goal', setWeeklyGoal);

// Virtual Study Rooms
router.get('/rooms', getRooms);
router.post('/rooms', createRoom);
router.put('/rooms/:id', updateRoom);
router.delete('/rooms/:id', deleteRoom);
router.post('/rooms/:id/invite', inviteToRoom);
router.post('/rooms/:id/join', joinRoom);
router.post('/rooms/:id/leave', leaveRoom);
router.post('/rooms/:id/resources', addRoomResource);

// Skill Roadmaps
router.get('/roadmaps', getRoadmaps);
router.post('/roadmaps', createRoadmap);
router.delete('/roadmaps/:id', deleteRoadmap);
router.post('/roadmaps/:id/topics', addRoadmapTopic);
router.patch('/roadmaps/topics/:topicId/toggle', toggleRoadmapTopic);
router.delete('/roadmaps/topics/:topicId', deleteRoadmapTopic);

// Smart Exam Prep
router.get('/exam-prep', getExamPrepAnalytics);
router.post('/exam-prep/quiz', generatePracticeQuiz);
router.post('/exam-prep/attempts', submitQuizAttempt);

// Campus Resource Hub
router.get('/campus-hub', getCampusHubResources);
router.post('/campus-hub/:fileId/bookmark', toggleResourceBookmark);
router.post('/campus-hub/:fileId/review', submitResourceReview);
router.post('/campus-hub/:fileId/report', reportResource);

export default router;
