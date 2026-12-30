import React from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import App from './App'
import { FeedbackProvider } from './Feedback'
import './index.css'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Không retry khi hết phiên (401); các lỗi khác retry tối đa 3 lần
      retry: (failureCount, error) => error?.status !== 401 && failureCount < 3
    }
  }
})

createRoot(document.getElementById('root')).render(
  <QueryClientProvider client={queryClient}>
    <BrowserRouter>
      <FeedbackProvider>
        <App />
      </FeedbackProvider>
    </BrowserRouter>
  </QueryClientProvider>
)
