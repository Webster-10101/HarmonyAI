import { 
  Session, 
  Participant, 
  Message, 
  IdentifiedNeed,
  InsertSession,
  InsertParticipant,
  InsertMessage,
  InsertIdentifiedNeed,
  SessionWithParticipants,
  MessageWithParticipant,
  SessionDetail
} from '../shared/schema.js';

export interface IStorage {
  // Session operations
  createSession(data: InsertSession): Promise<Session>;
  getSession(id: string): Promise<Session | null>;
  getSessionWithParticipants(id: string): Promise<SessionWithParticipants | null>;
  getSessionDetail(id: string): Promise<SessionDetail | null>;
  updateSessionStatus(id: string, status: 'waiting' | 'active' | 'resolved' | 'paused'): Promise<Session | null>;
  updateSessionSummary(id: string, summary: string): Promise<Session | null>;
  endSession(id: string): Promise<Session | null>;

  // Participant operations
  addParticipant(data: InsertParticipant): Promise<Participant>;
  getParticipants(sessionId: string): Promise<Participant[]>;
  getParticipant(id: string): Promise<Participant | null>;
  updateParticipantActivity(id: string, isActive: boolean): Promise<Participant | null>;

  // Message operations
  addMessage(data: InsertMessage): Promise<Message>;
  getMessages(sessionId: string): Promise<MessageWithParticipant[]>;
  getRecentMessages(sessionId: string, limit: number): Promise<MessageWithParticipant[]>;

  // Identified needs operations
  addIdentifiedNeed(data: InsertIdentifiedNeed): Promise<IdentifiedNeed>;
  getIdentifiedNeeds(sessionId: string): Promise<(IdentifiedNeed & { participant: Participant | null })[]>;
  acknowledgeNeed(id: string): Promise<IdentifiedNeed | null>;
}

export class MemStorage implements IStorage {
  private sessions: Map<string, Session> = new Map();
  private participants: Map<string, Participant> = new Map();
  private messages: Map<string, Message> = new Map();
  private identifiedNeeds: Map<string, IdentifiedNeed> = new Map();

  private generateId(): string {
    return crypto.randomUUID();
  }

  // Session operations
  async createSession(data: InsertSession): Promise<Session> {
    const session: Session = {
      id: this.generateId(),
      ...data,
      createdAt: new Date(),
      endedAt: null,
    };
    this.sessions.set(session.id, session);
    return session;
  }

  async getSession(id: string): Promise<Session | null> {
    return this.sessions.get(id) || null;
  }

  async getSessionWithParticipants(id: string): Promise<SessionWithParticipants | null> {
    const session = this.sessions.get(id);
    if (!session) return null;

    const participants = Array.from(this.participants.values())
      .filter(p => p.sessionId === id);

    return {
      ...session,
      participants,
    };
  }

  async getSessionDetail(id: string): Promise<SessionDetail | null> {
    const session = this.sessions.get(id);
    if (!session) return null;

    const participants = Array.from(this.participants.values())
      .filter(p => p.sessionId === id);

    const messages = Array.from(this.messages.values())
      .filter(m => m.sessionId === id)
      .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime())
      .map(message => ({
        ...message,
        participant: message.participantId ? 
          this.participants.get(message.participantId) || null : 
          null,
      }));

    const identifiedNeeds = Array.from(this.identifiedNeeds.values())
      .filter(n => n.sessionId === id)
      .map(need => ({
        ...need,
        participant: need.participantId ? 
          this.participants.get(need.participantId) || null : 
          null,
      }));

    return {
      ...session,
      participants,
      messages,
      identifiedNeeds,
    };
  }

  async updateSessionStatus(id: string, status: 'waiting' | 'active' | 'resolved' | 'paused'): Promise<Session | null> {
    const session = this.sessions.get(id);
    if (!session) return null;

    const updatedSession = { ...session, status };
    this.sessions.set(id, updatedSession);
    return updatedSession;
  }

  async updateSessionSummary(id: string, summary: string): Promise<Session | null> {
    const session = this.sessions.get(id);
    if (!session) return null;

    const updatedSession = { ...session, summary };
    this.sessions.set(id, updatedSession);
    return updatedSession;
  }

  async endSession(id: string): Promise<Session | null> {
    const session = this.sessions.get(id);
    if (!session) return null;

    const updatedSession = { 
      ...session, 
      status: 'resolved' as const, 
      endedAt: new Date() 
    };
    this.sessions.set(id, updatedSession);
    return updatedSession;
  }

  // Participant operations
  async addParticipant(data: InsertParticipant): Promise<Participant> {
    const participant: Participant = {
      id: this.generateId(),
      ...data,
      joinedAt: new Date(),
    };
    this.participants.set(participant.id, participant);
    return participant;
  }

  async getParticipants(sessionId: string): Promise<Participant[]> {
    return Array.from(this.participants.values())
      .filter(p => p.sessionId === sessionId);
  }

  async getParticipant(id: string): Promise<Participant | null> {
    return this.participants.get(id) || null;
  }

  async updateParticipantActivity(id: string, isActive: boolean): Promise<Participant | null> {
    const participant = this.participants.get(id);
    if (!participant) return null;

    const updatedParticipant = { ...participant, isActive };
    this.participants.set(id, updatedParticipant);
    return updatedParticipant;
  }

  // Message operations
  async addMessage(data: InsertMessage): Promise<Message> {
    const message: Message = {
      id: this.generateId(),
      ...data,
      timestamp: new Date(),
    };
    this.messages.set(message.id, message);
    return message;
  }

  async getMessages(sessionId: string): Promise<MessageWithParticipant[]> {
    return Array.from(this.messages.values())
      .filter(m => m.sessionId === sessionId)
      .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime())
      .map(message => ({
        ...message,
        participant: message.participantId ? 
          this.participants.get(message.participantId) || null : 
          null,
      }));
  }

  async getRecentMessages(sessionId: string, limit: number): Promise<MessageWithParticipant[]> {
    const messages = await this.getMessages(sessionId);
    return messages.slice(-limit);
  }

  // Identified needs operations
  async addIdentifiedNeed(data: InsertIdentifiedNeed): Promise<IdentifiedNeed> {
    const need: IdentifiedNeed = {
      id: this.generateId(),
      ...data,
      identifiedAt: new Date(),
    };
    this.identifiedNeeds.set(need.id, need);
    return need;
  }

  async getIdentifiedNeeds(sessionId: string): Promise<(IdentifiedNeed & { participant: Participant | null })[]> {
    return Array.from(this.identifiedNeeds.values())
      .filter(n => n.sessionId === sessionId)
      .map(need => ({
        ...need,
        participant: need.participantId ? 
          this.participants.get(need.participantId) || null : 
          null,
      }));
  }

  async acknowledgeNeed(id: string): Promise<IdentifiedNeed | null> {
    const need = this.identifiedNeeds.get(id);
    if (!need) return null;

    const updatedNeed = { ...need, isAcknowledged: true };
    this.identifiedNeeds.set(id, updatedNeed);
    return updatedNeed;
  }
}

export const storage = new MemStorage();