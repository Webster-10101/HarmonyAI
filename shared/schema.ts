import { pgTable, text, timestamp, uuid, jsonb, boolean } from 'drizzle-orm/pg-core';
import { createInsertSchema } from 'drizzle-zod';
import { z } from 'zod';

// Sessions table - represents a mediation session
export const sessions = pgTable('sessions', {
  id: uuid('id').primaryKey().defaultRandom(),
  title: text('title').notNull(),
  status: text('status').$type<'waiting' | 'active' | 'resolved' | 'paused'>().notNull().default('waiting'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  endedAt: timestamp('ended_at'),
  summary: text('summary'), // AI-generated summary of resolution
});

// Participants table - people in a mediation session
export const participants = pgTable('participants', {
  id: uuid('id').primaryKey().defaultRandom(),
  sessionId: uuid('session_id').notNull().references(() => sessions.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  role: text('role').$type<'participant' | 'mediator'>().notNull().default('participant'),
  isActive: boolean('is_active').notNull().default(true),
  joinedAt: timestamp('joined_at').notNull().defaultNow(),
});

// Messages table - all communication in a session
export const messages = pgTable('messages', {
  id: uuid('id').primaryKey().defaultRandom(),
  sessionId: uuid('session_id').notNull().references(() => sessions.id, { onDelete: 'cascade' }),
  participantId: uuid('participant_id').references(() => participants.id, { onDelete: 'set null' }),
  content: text('content').notNull(),
  type: text('type').$type<'user_text' | 'user_audio' | 'ai_mediation' | 'ai_insight' | 'ai_redirect'>().notNull(),
  isTranscribed: boolean('is_transcribed').notNull().default(false),
  originalAudio: text('original_audio'), // base64 audio data if transcribed
  timestamp: timestamp('timestamp').notNull().defaultNow(),
  metadata: jsonb('metadata'), // for additional context
});

// Identified needs table - underlying needs discovered during mediation
export const identifiedNeeds = pgTable('identified_needs', {
  id: uuid('id').primaryKey().defaultRandom(),
  sessionId: uuid('session_id').notNull().references(() => sessions.id, { onDelete: 'cascade' }),
  participantId: uuid('participant_id').references(() => participants.id, { onDelete: 'set null' }),
  need: text('need').notNull(), // e.g., "feeling heard", "security", "autonomy"
  description: text('description'), // AI explanation of the need
  isAcknowledged: boolean('is_acknowledged').notNull().default(false),
  identifiedAt: timestamp('identified_at').notNull().defaultNow(),
});

// Insert schemas using drizzle-zod
export const insertSessionSchema = createInsertSchema(sessions).omit({
  id: true,
  createdAt: true,
});

export const insertParticipantSchema = createInsertSchema(participants).omit({
  id: true,
  joinedAt: true,
});

export const insertMessageSchema = createInsertSchema(messages).omit({
  id: true,
  timestamp: true,
});

export const insertIdentifiedNeedSchema = createInsertSchema(identifiedNeeds).omit({
  id: true,
  identifiedAt: true,
});

// Insert types
export type InsertSession = z.infer<typeof insertSessionSchema>;
export type InsertParticipant = z.infer<typeof insertParticipantSchema>;
export type InsertMessage = z.infer<typeof insertMessageSchema>;
export type InsertIdentifiedNeed = z.infer<typeof insertIdentifiedNeedSchema>;

// Select types
export type Session = typeof sessions.$inferSelect;
export type Participant = typeof participants.$inferSelect;
export type Message = typeof messages.$inferSelect;
export type IdentifiedNeed = typeof identifiedNeeds.$inferSelect;

// Extended types for frontend
export type SessionWithParticipants = Session & {
  participants: Participant[];
};

export type MessageWithParticipant = Message & {
  participant: Participant | null;
};

export type SessionDetail = Session & {
  participants: Participant[];
  messages: MessageWithParticipant[];
  identifiedNeeds: (IdentifiedNeed & { participant: Participant | null })[];
};