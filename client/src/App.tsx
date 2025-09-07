import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from '@/lib/queryClient'
import { Router, Route, Switch } from 'wouter'
import HomePage from '@/pages/HomePage'
import SessionPage from '@/pages/SessionPage'

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Router>
        <div className="min-h-screen bg-background">
          <Switch>
            <Route path="/" component={HomePage} />
            <Route path="/session/:id" component={SessionPage} />
          </Switch>
        </div>
      </Router>
    </QueryClientProvider>
  )
}

export default App