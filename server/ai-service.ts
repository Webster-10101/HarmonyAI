import { SessionDetail, Message, Participant } from '@shared/schema';

interface IdentifiedNeed {
  participantId: string | null;
  need: string;
  description: string;
}

interface AiResponse {
  message?: string;
  type: 'ai_mediation' | 'ai_insight' | 'ai_redirect';
  identifiedNeeds?: IdentifiedNeed[];
}

class AiMediatorService {
  private apiKey: string | undefined;

  constructor() {
    this.apiKey = process.env.OPENAI_API_KEY;
  }

  private async callOpenAI(messages: any[], temperature = 0.7) {
    if (!this.apiKey) {
      throw new Error('OpenAI API key not configured');
    }

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4',
        messages,
        temperature,
        max_tokens: 500,
      }),
    });

    if (!response.ok) {
      throw new Error(`OpenAI API error: ${response.statusText}`);
    }

    const data = await response.json();
    return data.choices[0]?.message?.content || '';
  }

  async generateWelcomeMessage(participants: Participant[]): Promise<string> {
    const participantNames = participants.map(p => p.name).join(' and ');
    
    const messages = [
      {
        role: 'system',
        content: `You are an AI mediator trained in non-violent communication principles. You help people resolve conflicts by focusing on underlying needs, feelings, and collaborative solutions. You are warm, empathetic, but also direct when needed.`,
      },
      {
        role: 'user',
        content: `Generate a welcoming message for a mediation session between ${participantNames}. Set the tone for respectful, honest communication and explain how you'll help them work through their disagreement together.`,
      },
    ];

    return await this.callOpenAI(messages, 0.8);
  }

  async generateResponse(sessionDetail: SessionDetail, latestMessage: Message): Promise<AiResponse> {
    const participant = latestMessage.participantId ? 
      sessionDetail.participants.find(p => p.id === latestMessage.participantId) : null;
    
    // Build conversation context
    const recentMessages = sessionDetail.messages.slice(-10); // Last 10 messages for context
    const conversationHistory = recentMessages.map(msg => {
      const speaker = msg.participant?.name || 'AI Mediator';
      return `${speaker}: ${msg.content}`;
    }).join('\n');

    const identifiedNeeds = sessionDetail.identifiedNeeds.map(need => {
      const participant = need.participant?.name || 'Unknown';
      return `${participant} needs: ${need.need} (${need.description})`;
    }).join('\n');

    const systemPrompt = `You are an AI mediator trained in non-violent communication (NVC). Your role is to:

1. Help people express their feelings and needs clearly
2. Identify underlying needs behind positions and complaints
3. Facilitate understanding between parties
4. Guide toward collaborative solutions
5. Gently redirect when someone is being unreasonable, blaming, or attacking
6. Stay neutral but honest - you can call out problematic behavior constructively

Key principles:
- Focus on feelings and needs, not judgments
- Separate observation from evaluation
- Encourage "I" statements
- Look for win-win solutions
- Be direct but compassionate when redirecting

Current conversation:
${conversationHistory}

Previously identified needs:
${identifiedNeeds}

The latest message is from ${participant?.name || 'Unknown'}: "${latestMessage.content}"

Respond with guidance, questions, or insights that move the conversation toward understanding and resolution. If you identify new underlying needs, also provide them.`;

    const messages = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: `Please respond to the latest message and help facilitate the conversation.` },
    ];

    const aiMessage = await this.callOpenAI(messages);

    // Determine response type based on content
    let responseType: 'ai_mediation' | 'ai_insight' | 'ai_redirect' = 'ai_mediation';
    
    if (aiMessage.toLowerCase().includes('redirect') || 
        aiMessage.toLowerCase().includes('however') ||
        aiMessage.toLowerCase().includes('let\'s refocus')) {
      responseType = 'ai_redirect';
    } else if (aiMessage.toLowerCase().includes('notice') || 
               aiMessage.toLowerCase().includes('seems like') ||
               aiMessage.toLowerCase().includes('insight')) {
      responseType = 'ai_insight';
    }

    // Check for newly identified needs
    const identifiedNeeds = await this.extractNeeds(sessionDetail, latestMessage);

    return {
      message: aiMessage,
      type: responseType,
      identifiedNeeds: identifiedNeeds.length > 0 ? identifiedNeeds : undefined,
    };
  }

  private async extractNeeds(sessionDetail: SessionDetail, message: Message): Promise<IdentifiedNeed[]> {
    const participant = message.participantId ? 
      sessionDetail.participants.find(p => p.id === message.participantId) : null;

    if (!participant) return [];

    const messages = [
      {
        role: 'system',
        content: `You are an expert at identifying underlying human needs in communication. Based on what someone says, identify their core needs using Maslow's hierarchy and NVC principles.

Common needs include: safety, security, understanding, autonomy, connection, respect, appreciation, trust, fairness, belonging, competence, meaning, etc.

Respond with a JSON array of identified needs. Each need should have:
{
  "need": "brief need name",
  "description": "explanation of how this need appears in their message"
}

Only return needs that are clearly evident. If no clear needs are identified, return an empty array.`,
      },
      {
        role: 'user',
        content: `Person said: "${message.content}"\n\nWhat underlying needs can you identify in this message?`,
      },
    ];

    try {
      const response = await this.callOpenAI(messages, 0.3);
      const needs = JSON.parse(response);
      
      return needs.map((need: any) => ({
        participantId: participant.id,
        need: need.need,
        description: need.description,
      }));
    } catch (error) {
      console.error('Error extracting needs:', error);
      return [];
    }
  }

  async transcribeAudio(audioData: string): Promise<string> {
    if (!this.apiKey) {
      throw new Error('OpenAI API key not configured');
    }

    // Convert base64 to blob for OpenAI Whisper API
    const audioBlob = this.base64ToBlob(audioData);
    
    const formData = new FormData();
    formData.append('file', audioBlob, 'audio.webm');
    formData.append('model', 'whisper-1');

    const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
      },
      body: formData,
    });

    if (!response.ok) {
      throw new Error(`Whisper API error: ${response.statusText}`);
    }

    const data = await response.json();
    return data.text || '';
  }

  private base64ToBlob(base64: string): Blob {
    const byteCharacters = atob(base64.split(',')[1] || base64);
    const byteNumbers = new Array(byteCharacters.length);
    
    for (let i = 0; i < byteCharacters.length; i++) {
      byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    
    const byteArray = new Uint8Array(byteNumbers);
    return new Blob([byteArray], { type: 'audio/webm' });
  }

  async generateSessionSummary(sessionDetail: SessionDetail): Promise<string> {
    const messages = sessionDetail.messages
      .filter(m => m.type === 'user_text' || m.type === 'user_audio')
      .map(m => `${m.participant?.name || 'Unknown'}: ${m.content}`)
      .join('\n');

    const needs = sessionDetail.identifiedNeeds.map(need => 
      `${need.participant?.name || 'Unknown'} needs ${need.need}: ${need.description}`
    ).join('\n');

    const systemPrompt = `Summarize this mediation session focusing on:
1. Key issues discussed
2. Underlying needs identified
3. Progress made toward understanding
4. Any agreements or next steps
5. Overall tone and outcome

Be concise but comprehensive.

Conversation:
${messages}

Identified needs:
${needs}`;

    const summaryMessages = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: 'Please provide a summary of this mediation session.' },
    ];

    return await this.callOpenAI(summaryMessages, 0.5);
  }
}

export const aiMediatorService = new AiMediatorService();