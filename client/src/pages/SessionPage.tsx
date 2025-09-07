import { useState, useEffect, useRef } from 'react'
import { useParams } from 'wouter'
import { useQuery, useMutation } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { apiRequest, queryClient } from '@/lib/queryClient'
import { Mic, MicOff, Send, Users, Heart } from 'lucide-react'
import type { SessionDetail, MessageWithParticipant } from '@shared/schema'

export default function SessionPage() {
  const { id: sessionId } = useParams()
  const [participantName, setParticipantName] = useState('')
  const [message, setMessage] = useState('')
  const [isRecording, setIsRecording] = useState(false)
  const [currentParticipant, setCurrentParticipant] = useState<string | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const { data: session, isLoading } = useQuery({
    queryKey: ['/api/sessions', sessionId],
    queryFn: () => apiRequest(`/api/sessions/${sessionId}`),
    refetchInterval: 2000, // Poll for updates
  })

  const joinSessionMutation = useMutation({
    mutationFn: (name: string) => apiRequest(`/api/sessions/${sessionId}/participants`, {
      method: 'POST',
      body: JSON.stringify({ name, role: 'participant' }),
    }),
    onSuccess: (participant) => {
      setCurrentParticipant(participant.id)
      queryClient.invalidateQueries({ queryKey: ['/api/sessions', sessionId] })
    },
  })

  const sendMessageMutation = useMutation({
    mutationFn: (content: string) => apiRequest(`/api/sessions/${sessionId}/messages`, {
      method: 'POST',
      body: JSON.stringify({
        participantId: currentParticipant,
        content,
        type: 'user_text',
        isTranscribed: false,
      }),
    }),
    onSuccess: () => {
      setMessage('')
      queryClient.invalidateQueries({ queryKey: ['/api/sessions', sessionId] })
    },
  })

  const handleJoinSession = () => {
    if (participantName.trim()) {
      joinSessionMutation.mutate(participantName.trim())
    }
  }

  const handleSendMessage = () => {
    if (message.trim() && currentParticipant) {
      sendMessageMutation.mutate(message.trim())
    }
  }

  const handleVoiceRecording = async () => {
    if (!isRecording) {
      // Start recording
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
        const mediaRecorder = new MediaRecorder(stream)
        const audioChunks: BlobPart[] = []

        mediaRecorder.ondataavailable = (event) => {
          audioChunks.push(event.data)
        }

        mediaRecorder.onstop = async () => {
          const audioBlob = new Blob(audioChunks, { type: 'audio/webm' })
          const reader = new FileReader()
          reader.onload = async () => {
            const base64Audio = reader.result as string
            
            try {
              // Transcribe audio
              const transcribeResponse = await apiRequest('/api/transcribe', {
                method: 'POST',
                body: JSON.stringify({ audioData: base64Audio }),
              })

              // Send transcribed message
              if (transcribeResponse.transcription && currentParticipant) {
                await apiRequest(`/api/sessions/${sessionId}/messages`, {
                  method: 'POST',
                  body: JSON.stringify({
                    participantId: currentParticipant,
                    content: transcribeResponse.transcription,
                    type: 'user_audio',
                    isTranscribed: true,
                    originalAudio: base64Audio,
                  }),
                })
                queryClient.invalidateQueries({ queryKey: ['/api/sessions', sessionId] })
              }
            } catch (error) {
              console.error('Transcription error:', error)
            }
          }
          reader.readAsDataURL(audioBlob)
          
          // Stop all tracks
          stream.getTracks().forEach(track => track.stop())
        }

        mediaRecorder.start()
        setIsRecording(true)

        // Store recorder reference for stopping
        ;(window as any).currentRecorder = mediaRecorder
      } catch (error) {
        console.error('Error accessing microphone:', error)
      }
    } else {
      // Stop recording
      const recorder = (window as any).currentRecorder
      if (recorder) {
        recorder.stop()
        setIsRecording(false)
      }
    }
  }

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [session?.messages])

  if (isLoading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          <div className="text-center">Loading session...</div>
        </div>
      </div>
    )
  }

  if (!session) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          <div className="text-center">Session not found</div>
        </div>
      </div>
    )
  }

  const userParticipants = session.participants?.filter((p: any) => p.role === 'participant') || []
  const hasJoined = currentParticipant && userParticipants.some((p: any) => p.id === currentParticipant)

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center gap-2 mb-2">
            <Heart className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold">{session.title}</h1>
          </div>
          <div className="flex items-center gap-4 text-sm text-muted-foreground">
            <div className="flex items-center gap-1">
              <Users className="h-4 w-4" />
              <span data-testid="text-participant-count">{userParticipants.length} participant{userParticipants.length !== 1 ? 's' : ''}</span>
            </div>
            <div className={`px-2 py-1 rounded-full text-xs ${
              session.status === 'active' ? 'bg-green-100 text-green-800' :
              session.status === 'waiting' ? 'bg-yellow-100 text-yellow-800' :
              'bg-gray-100 text-gray-800'
            }`}>
              {session.status}
            </div>
          </div>
        </div>

        {/* Join Session Form */}
        {!hasJoined && (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>Join the Session</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label htmlFor="participant-name" className="block text-sm font-medium mb-2">
                  Your name
                </label>
                <Input
                  id="participant-name"
                  data-testid="input-participant-name"
                  placeholder="Enter your name"
                  value={participantName}
                  onChange={(e) => setParticipantName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleJoinSession()}
                />
              </div>
              <Button 
                onClick={handleJoinSession}
                disabled={!participantName.trim() || joinSessionMutation.isPending}
                data-testid="button-join-session"
              >
                {joinSessionMutation.isPending ? 'Joining...' : 'Join Session'}
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Messages */}
        {hasJoined && (
          <>
            <Card className="mb-6">
              <CardHeader>
                <CardTitle>Conversation</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4 max-h-96 overflow-y-auto">
                  {session.messages?.map((msg: MessageWithParticipant) => (
                    <div
                      key={msg.id}
                      className={`p-3 rounded-lg ${
                        msg.participantId === currentParticipant 
                          ? 'bg-primary text-primary-foreground ml-8' 
                          : msg.participant
                          ? 'bg-secondary mr-8'
                          : 'bg-muted mx-4 border-l-4 border-primary'
                      }`}
                      data-testid={`message-${msg.id}`}
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-sm font-medium">
                          {msg.participant?.name || 'AI Mediator'}
                        </span>
                        {msg.isTranscribed && (
                          <span className="text-xs bg-blue-100 text-blue-800 px-1 rounded">
                            transcribed
                          </span>
                        )}
                      </div>
                      <p className="text-sm">{msg.content}</p>
                    </div>
                  ))}
                  <div ref={messagesEndRef} />
                </div>
              </CardContent>
            </Card>

            {/* Message Input */}
            <Card>
              <CardContent className="pt-6">
                <div className="flex gap-2">
                  <Input
                    placeholder="Share your thoughts or feelings..."
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                    data-testid="input-message"
                  />
                  <Button
                    onClick={handleVoiceRecording}
                    variant={isRecording ? "destructive" : "outline"}
                    size="icon"
                    data-testid="button-voice-record"
                  >
                    {isRecording ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                  </Button>
                  <Button
                    onClick={handleSendMessage}
                    disabled={!message.trim() || sendMessageMutation.isPending}
                    data-testid="button-send-message"
                  >
                    <Send className="h-4 w-4" />
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  Click the microphone to record a voice message, or type your message
                </p>
              </CardContent>
            </Card>
          </>
        )}

        {/* Identified Needs */}
        {session.identifiedNeeds && session.identifiedNeeds.length > 0 && (
          <Card className="mt-6">
            <CardHeader>
              <CardTitle>Identified Needs</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {session.identifiedNeeds.map((need: any) => (
                  <div key={need.id} className="p-2 bg-blue-50 rounded">
                    <div className="font-medium text-sm">
                      {need.participant?.name || 'Someone'} needs: {need.need}
                    </div>
                    <div className="text-sm text-muted-foreground">
                      {need.description}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}