import express from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import {
  getCourses, createCourse, updateCourse, deleteCourse,
  getNotes, createNote, updateNote, deleteNote,
  getTasks, createTask, updateTask, deleteTask,
  getExams, createExam, updateExam, deleteExam,
  getSessions, createSession, updateSession, deleteSession,
  getDashboardSummary
} from '../controllers/studyController.js';

const router = express.Router();

router.use(requireAuth);

router.get('/dashboard-summary', getDashboardSummary);

router.get('/courses', getCourses);
router.post('/courses', createCourse);
router.put('/courses/:id', updateCourse);
router.delete('/courses/:id', deleteCourse);

router.get('/notes', getNotes);
router.post('/notes', createNote);
router.put('/notes/:id', updateNote);
router.delete('/notes/:id', deleteNote);

router.get('/tasks', getTasks);
router.post('/tasks', createTask);
router.put('/tasks/:id', updateTask);
router.delete('/tasks/:id', deleteTask);

router.get('/exams', getExams);
router.post('/exams', createExam);
router.put('/exams/:id', updateExam);
router.delete('/exams/:id', deleteExam);

router.get('/sessions', getSessions);
router.post('/sessions', createSession);
router.put('/sessions/:id', updateSession);
router.delete('/sessions/:id', deleteSession);

export default router;
