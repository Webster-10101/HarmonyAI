import { Router } from 'express';
import { z } from 'zod';
import { storage } from './storage.js';
import { 
  insertSessionSchema, 
  insertParticipantSchema, 
  insertMessageSchema,
  insertIdentifiedNeedSchema 
} from '../shared/schema.js';
import { aiMediatorService } from './ai-service.js';

const router = Router();

// Session routes
router.post('/api/sessions', async (req, res) => {
  try {
    const data = insertSessionSchema.parse(req.body);
    const session = await storage.createSession(data);
    
    // Add AI mediator as a participant
    await storage.addParticipant({
      sessionId: session.id,
      name: 'AI Mediator',
      role: 'mediator',
      isActive: true,
    });

    res.json(session);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Invalid request' });
  }
});

router.get('/api/sessions/:id', async (req, res) => {
  try {
    const sessionDetail = await storage.getSessionDetail(req.params.id);
    if (!sessionDetail) {
      return res.status(404).json({ error: 'Session not found' });
    }
    res.json(sessionDetail);
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.patch('/api/sessions/:id/status', async (req, res) => {
  try {
    const { status } = z.object({ status: z.enum(['waiting', 'active', 'resolved', 'paused']) }).parse(req.body);
    const session = await storage.updateSessionStatus(req.params.id, status);
    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }
    res.json(session);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Invalid request' });
  }
});

router.post('/api/sessions/:id/end', async (req, res) => {
  try {
    const { summary } = z.object({ summary: z.string().optional() }).parse(req.body);
    
    if (summary) {
      await storage.updateSessionSummary(req.params.id, summary);
    }
    
    const session = await storage.endSession(req.params.id);
    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }
    res.json(session);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Invalid request' });
  }
});

// Participant routes
router.post('/api/sessions/:sessionId/participants', async (req, res) => {
  try {
    const data = insertParticipantSchema.parse({
      ...req.body,
      sessionId: req.params.sessionId,
    });
    const participant = await storage.addParticipant(data);
    
    // Start mediation if this is the second participant
    const allParticipants = await storage.getParticipants(req.params.sessionId);
    const userParticipants = allParticipants.filter(p => p.role === 'participant');
    
    if (userParticipants.length >= 2) {
      await storage.updateSessionStatus(req.params.sessionId, 'active');
      
      // AI sends welcome message
      const welcomeMessage = await aiMediatorService.generateWelcomeMessage(userParticipants);
      await storage.addMessage({
        sessionId: req.params.sessionId,
        participantId: null, // AI message
        content: welcomeMessage,
        type: 'ai_mediation',
        isTranscribed: false,
      });
    }
    
    res.json(participant);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Invalid request' });
  }
});

router.get('/api/sessions/:sessionId/participants', async (req, res) => {
  try {
    const participants = await storage.getParticipants(req.params.sessionId);
    res.json(participants);
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Message routes
router.post('/api/sessions/:sessionId/messages', async (req, res) => {
  try {
    const data = insertMessageSchema.parse({
      ...req.body,
      sessionId: req.params.sessionId,
    });
    
    const message = await storage.addMessage(data);
    
    // If this is a user message, trigger AI response
    if (data.type === 'user_text' || data.type === 'user_audio') {
      const sessionDetail = await storage.getSessionDetail(req.params.sessionId);
      if (sessionDetail) {
        const aiResponse = await aiMediatorService.generateResponse(sessionDetail, message);
        
        if (aiResponse.message) {
          await storage.addMessage({
            sessionId: req.params.sessionId,
            participantId: null,
            content: aiResponse.message,
            type: aiResponse.type,
            isTranscribed: false,
          });
        }
        
        // Add any identified needs
        if (aiResponse.identifiedNeeds) {
          for (const need of aiResponse.identifiedNeeds) {
            await storage.addIdentifiedNeed({
              sessionId: req.params.sessionId,
              participantId: need.participantId,
              need: need.need,
              description: need.description,
              isAcknowledged: false,
            });
          }
        }
      }
    }
    
    res.json(message);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Invalid request' });
  }
});

router.get('/api/sessions/:sessionId/messages', async (req, res) => {
  try {
    const messages = await storage.getMessages(req.params.sessionId);
    res.json(messages);
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Transcription route
router.post('/api/transcribe', async (req, res) => {
  try {
    const { audioData } = z.object({ audioData: z.string() }).parse(req.body);
    const transcription = await aiMediatorService.transcribeAudio(audioData);
    res.json({ transcription });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Transcription failed' });
  }
});

// Identified needs routes
router.get('/api/sessions/:sessionId/needs', async (req, res) => {
  try {
    const needs = await storage.getIdentifiedNeeds(req.params.sessionId);
    res.json(needs);
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.patch('/api/needs/:id/acknowledge', async (req, res) => {
  try {
    const need = await storage.acknowledgeNeed(req.params.id);
    if (!need) {
      return res.status(404).json({ error: 'Need not found' });
    }
    res.json(need);
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;