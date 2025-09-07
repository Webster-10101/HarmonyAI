# AI Mediation Platform

## Overview

This project is an AI-powered conflict mediation platform that helps couples, families, and individuals resolve disagreements using non-violent communication principles. The system provides a collaborative environment where an AI mediator facilitates conversations, identifies underlying needs, and guides participants toward mutual understanding.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 19 with TypeScript
- **Styling**: Tailwind CSS with custom design system
- **State Management**: TanStack Query for server state
- **Build System**: Vite for fast development and building
- **Routing**: Wouter for lightweight client-side routing

### Backend Architecture
- **Runtime/Framework**: Node.js with Express
- **API Design**: RESTful APIs with Zod validation
- **Authentication**: Session-based (participants join by name)
- **Middleware**: JSON parsing, audio data handling (50MB limit)
- **AI Integration**: OpenAI GPT-4 for mediation and Whisper for transcription

### Data Storage
- **Database**: In-memory storage (MemStorage class)
- **ORM/Query Builder**: Drizzle ORM with schema definitions
- **Schema Management**: TypeScript schema with Zod validation
- **Data Modeling**: Sessions, Participants, Messages, and Identified Needs

### Development Environment
- **Package Management**: npm
- **Environment Configuration**: Replit Secrets for API keys
- **Development Scripts**: `npx tsx server/index.ts` to start the application

## Core Features

### AI Mediation
- Non-violent communication principles
- Identifies underlying needs behind expressed positions
- Provides gentle redirection when conversations become unproductive
- Generates session summaries

### Communication Methods
- Text-based messaging
- Voice recording with automatic transcription
- Real-time conversation updates

### Session Management
- Create mediation sessions with custom titles
- Join sessions with participant names
- Track session status (waiting, active, resolved, paused)
- Identify and acknowledge underlying needs

## External Dependencies

### Core Dependencies
- React/ReactDOM for UI framework
- Express for backend server
- Drizzle ORM for data modeling
- TanStack Query for data fetching
- Wouter for routing
- Zod for validation

### Development Dependencies
- TypeScript for type safety
- Vite for build tooling
- Tailwind CSS for styling
- tsx for TypeScript execution

### Third-Party Services
- OpenAI API for GPT-4 mediation responses
- OpenAI Whisper API for speech-to-text transcription

### Database Services
- Currently using in-memory storage for development
- Schema prepared for PostgreSQL migration if needed
- All data models include proper relationships and validation