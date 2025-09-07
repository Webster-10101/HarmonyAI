import { useState } from 'react'
import { useLocation } from 'wouter'
import { useMutation } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { apiRequest } from '@/lib/queryClient'
import { Heart, Users, MessageCircle } from 'lucide-react'

export default function HomePage() {
  const [, setLocation] = useLocation()
  const [sessionTitle, setSessionTitle] = useState('')

  const createSessionMutation = useMutation({
    mutationFn: (title: string) => apiRequest('/api/sessions', {
      method: 'POST',
      body: JSON.stringify({ title, status: 'waiting' }),
    }),
    onSuccess: (session) => {
      setLocation(`/session/${session.id}`)
    },
  })

  const handleCreateSession = () => {
    if (sessionTitle.trim()) {
      createSessionMutation.mutate(sessionTitle.trim())
    }
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="text-center mb-12">
          <div className="flex items-center justify-center gap-2 mb-4">
            <Heart className="h-8 w-8 text-primary" />
            <h1 className="text-4xl font-bold">AI Mediation</h1>
          </div>
          <p className="text-xl text-muted-foreground">
            Collaborative conflict resolution using non-violent communication
          </p>
        </div>

        {/* Features */}
        <div className="grid md:grid-cols-3 gap-6 mb-12">
          <Card>
            <CardHeader className="text-center">
              <Users className="h-12 w-12 text-primary mx-auto mb-2" />
              <CardTitle className="text-lg">Understanding</CardTitle>
            </CardHeader>
            <CardContent>
              <CardDescription className="text-center">
                Help each person express their feelings and underlying needs clearly
              </CardDescription>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="text-center">
              <MessageCircle className="h-12 w-12 text-primary mx-auto mb-2" />
              <CardTitle className="text-lg">Communication</CardTitle>
            </CardHeader>
            <CardContent>
              <CardDescription className="text-center">
                Guide conversations away from blame toward collaborative solutions
              </CardDescription>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="text-center">
              <Heart className="h-12 w-12 text-primary mx-auto mb-2" />
              <CardTitle className="text-lg">Connection</CardTitle>
            </CardHeader>
            <CardContent>
              <CardDescription className="text-center">
                Build empathy and understanding between people in disagreement
              </CardDescription>
            </CardContent>
          </Card>
        </div>

        {/* Create Session */}
        <Card className="max-w-md mx-auto">
          <CardHeader>
            <CardTitle>Start a Mediation Session</CardTitle>
            <CardDescription>
              Create a safe space to work through your disagreement together
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label htmlFor="session-title" className="block text-sm font-medium mb-2">
                What would you like to discuss?
              </label>
              <Input
                id="session-title"
                data-testid="input-session-title"
                placeholder="e.g., Household responsibilities, Communication issues..."
                value={sessionTitle}
                onChange={(e) => setSessionTitle(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleCreateSession()}
              />
            </div>
            <Button 
              onClick={handleCreateSession}
              disabled={!sessionTitle.trim() || createSessionMutation.isPending}
              className="w-full"
              data-testid="button-create-session"
            >
              {createSessionMutation.isPending ? 'Creating...' : 'Create Session'}
            </Button>
          </CardContent>
        </Card>

        {/* How it works */}
        <div className="mt-16 text-center">
          <h2 className="text-2xl font-semibold mb-8">How It Works</h2>
          <div className="grid md:grid-cols-2 gap-8 max-w-3xl mx-auto">
            <div className="space-y-4">
              <div className="bg-primary/10 rounded-full w-12 h-12 flex items-center justify-center mx-auto">
                <span className="text-primary font-semibold">1</span>
              </div>
              <h3 className="font-semibold">Share Your Perspective</h3>
              <p className="text-muted-foreground">
                Each person takes turns sharing their view using text or voice
              </p>
            </div>
            <div className="space-y-4">
              <div className="bg-primary/10 rounded-full w-12 h-12 flex items-center justify-center mx-auto">
                <span className="text-primary font-semibold">2</span>
              </div>
              <h3 className="font-semibold">AI Facilitates</h3>
              <p className="text-muted-foreground">
                The AI helps identify needs and guides toward mutual understanding
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}