'use client'

import React, { useState, Suspense, useRef, useEffect } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'

// Custom CSS for enhanced scrollbar - always visible elevator with arrows
const scrollbarStyles = `
  .conversation-container::-webkit-scrollbar {
    width: 14px;
  }
  .conversation-container::-webkit-scrollbar-track {
    background: #f1f5f9;
    border-radius: 7px;
  }
  .conversation-container::-webkit-scrollbar-thumb {
    background: #3b82f6;
    border-radius: 7px;
    border: 2px solid #f1f5f9;
  }
  .conversation-container::-webkit-scrollbar-thumb:hover {
    background: #2563eb;
  }
  .conversation-container::-webkit-scrollbar-corner {
    background: #f1f5f9;
  }
  
  .custom-scrollbar::-webkit-scrollbar-button {
    display: block !important;
    height: 20px;
    background: linear-gradient(180deg, #3b82f6 0%, #1d4ed8 100%);
    border-radius: 4px;
    border: 1px solid #e5e7eb;
    opacity: 1 !important;
    visibility: visible !important;
  }
  
  .custom-scrollbar::-webkit-scrollbar-button:hover {
    background: linear-gradient(180deg, #2563eb 0%, #1e40af 100%);
  }
  
  .custom-scrollbar::-webkit-scrollbar-button:vertical:start:decrement {
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='white' viewBox='0 0 24 24'%3E%3Cpath d='M7 14l5-5 5 5z'/%3E%3C/svg%3E");
    background-repeat: no-repeat;
    background-position: center;
    background-size: 12px;
  }
  
  .custom-scrollbar::-webkit-scrollbar-button:vertical:end:increment {
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='white' viewBox='0 0 24 24'%3E%3Cpath d='M7 10l5 5 5-5z'/%3E%3C/svg%3E");
    background-repeat: no-repeat;
    background-position: center;
    background-size: 12px;
  }
  
  .dark .custom-scrollbar {
    scrollbar-color: #3b82f6 #374151;
  }
  
  .dark .custom-scrollbar::-webkit-scrollbar {
    background: #374151;
  }
  
  .dark .custom-scrollbar::-webkit-scrollbar-track {
    background: #374151;
  }
  
  .dark .custom-scrollbar::-webkit-scrollbar-thumb {
    border-color: #374151;
  }
  
  .dark .custom-scrollbar::-webkit-scrollbar-button {
    background: linear-gradient(180deg, #3b82f6 0%, #1d4ed8 100%);
    border-color: #4b5563;
  }
  
  .dark .custom-scrollbar::-webkit-scrollbar-button:hover {
    background: linear-gradient(180deg, #2563eb 0%, #1e40af 100%);
  }
  
  .dark .custom-scrollbar::-webkit-scrollbar-corner {
    background: #374151;
  }
`

interface ConversationItem {
  id: string
  question: string
  answer: string
  citations: any[]
  timestamp: Date
}

const decript = (input: string): string => {
  return input
    .split('')
    .map(char => {
      if (char === '0') {
        return ' '
      }
      return String.fromCharCode(char.charCodeAt(0) - 2)
    })
    .join('')
}

function ContactForm() {
  const searchParams = useSearchParams()
  const rawUser = searchParams.get('u')
  const user = rawUser ? decript(rawUser) : 'someone'
  const [formData, setFormData] = useState({
    question: ''
  })
  const [conversation, setConversation] = useState<ConversationItem[]>([])
  const [conversationHistory, setConversationHistory] = useState<ConversationItem[]>([])
  const [showHistory, setShowHistory] = useState(false)
  const [currentQuestion, setCurrentQuestion] = useState('')
  const [currentAnswer, setCurrentAnswer] = useState('')
  const [currentCitations, setCurrentCitations] = useState<any[]>([])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [message, setMessage] = useState('')
  const conversationEndRef = useRef<HTMLDivElement>(null)

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: value
    }))
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      if (!isSubmitting && formData.question.trim()) {
        handleSubmit(e as any)
      }
    }
  }



  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.question.trim()) return
    
    const questionToSubmit = formData.question
    const conversationId = Date.now().toString()
    
    setIsSubmitting(true)
    setMessage('')
    setFormData({ question: '' }) // Clear form immediately
    
    // Save current Q&A to history before starting new question
    if (currentQuestion && currentAnswer) {
      const historyItem: ConversationItem = {
        id: Date.now().toString() + '_history',
        question: currentQuestion,
        answer: currentAnswer,
        citations: currentCitations,
        timestamp: new Date()
      }
      setConversationHistory(prev => [...prev, historyItem])
    }
    
    // Clear current Q&A and set new question
    setCurrentAnswer('')
    setCurrentCitations([])
    setCurrentQuestion(questionToSubmit)

    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ question: questionToSubmit, user }),
      })

      if (response.ok) {
        console.log('Response is OK, checking for streaming...')
        
        if (response.body) {
          console.log('Response has body, starting stream...')
          const reader = response.body.getReader()
          const decoder = new TextDecoder()
          let streamedAnswer = ''

          try {
            while (true) {
              const { done, value } = await reader.read()
              if (done) {
                console.log('Stream completed')
                break
              }

              const chunk = decoder.decode(value, { stream: true })
              console.log('Received chunk:', chunk)
              
              const lines = chunk.split('\n')

              for (const line of lines) {
                if (line.trim() && line.startsWith('data: ')) {
                  try {
                    const jsonStr = line.slice(6).trim()
                    if (jsonStr) {
                      const data = JSON.parse(jsonStr)
                      console.log('Parsed data:', data)
                      
                      if (data.type === 'delta') {
                        streamedAnswer += data.content
                        setCurrentAnswer(streamedAnswer)
                      } else if (data.type === 'complete') {
                        console.log('Complete response received')
                        setCurrentCitations(data.citations || [])
                      } else if (data.type === 'fallback') {
                        console.log('Fallback response received')
                        setCurrentAnswer(data.content)
                      }
                    }
                  } catch (parseError) {
                    console.error('Error parsing SSE data:', parseError, 'Line:', line)
                  }
                }
              }
            }
          } catch (streamError) {
            console.error('Stream reading error:', streamError)
            throw streamError
          }
        } else {
          console.log('No response body, trying JSON response')
          const jsonResponse = await response.json()
          console.log('JSON response:', jsonResponse)
          
          if (jsonResponse.answer) {
            setCurrentAnswer(jsonResponse.answer)
            setCurrentCitations(jsonResponse.citations || [])
          } else {
            setMessage('No answer received')
          }
        }
      } else {
        // Try to read response as JSON for error details
        try {
          const errorData = await response.json()
          console.error('Error response:', errorData)
          setMessage(`Error: ${errorData.error || 'Unknown error'}`)
        } catch {
          setMessage(`Error: ${response.status} ${response.statusText}`)
        }
      }
    } catch (error) {
      console.error('Fetch error:', error)
      setMessage(`Network error: ${error instanceof Error ? error.message : 'Unknown error occurred'}`)
      
      // Set fallback answer for current Q&A
      setCurrentAnswer("I'm having trouble connecting to the AI service right now. This is a fallback response to confirm the interface is working. Please check the browser console for technical details.")
      setCurrentCitations([])
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: scrollbarStyles }} />
      <main className="h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 p-4 flex flex-col">
        <div className="max-w-4xl mx-auto h-full flex flex-col">
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl p-6 h-full flex flex-col">
            <div className="text-center mb-4 flex-shrink-0">
              <div className="flex items-center justify-center mb-2">
                <Image 
                  src="/framelink-icon.png.png" 
                  alt="FrameLink" 
                  width={40}
                  height={40}
                  className="mr-3"
                />
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
                  Support - Centro Médico de Algés
                </h1>
              </div>
              <p className="text-gray-600 dark:text-gray-300">
                Ask questions about our medical services and get instant answers
              </p>
            </div>
            
            <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">
              <div className="flex-shrink-0 mb-4">
                <label htmlFor="question" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Question
                </label>
                <div className="flex space-x-2">
                  <textarea
                    id="question"
                    name="question"
                    value={formData.question}
                    onChange={handleChange}
                    onKeyDown={handleKeyDown}
                    rows={2}
                    className="flex-1 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm p-3 focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:text-white"
                    placeholder="Ask your question here... (Press Enter to send, Shift+Enter for new line)"
                    required
                  />
                  <button
                    type="submit"
                    disabled={isSubmitting || !formData.question.trim()}
                    className="px-6 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {isSubmitting ? 'Sending...' : 'Send'}
                  </button>
                </div>
              </div>

              <div className="flex-1 flex flex-col min-h-0">
                <div className="flex items-center justify-between mb-1 flex-shrink-0">
                  <label htmlFor="conversation" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    Conversation
                  </label>
                  {conversationHistory.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowHistory(!showHistory)}
                      className="text-sm text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      {showHistory ? 'Hide History' : `Show History (${conversationHistory.length})`}
                    </button>
                  )}
                </div>
                <div 
                  className="conversation-container overflow-y-auto border border-gray-200 dark:border-gray-600 rounded-lg p-4 bg-white dark:bg-gray-700"
                  style={{ maxHeight: 'calc(100vh - 280px)' }}
                >
                {!currentQuestion && !isSubmitting && !currentAnswer ? (
                  <div className="text-center text-gray-500 dark:text-gray-400 mt-20">
                    Ask a question above and the conversation will appear here.
                  </div>
                ) : (
                  <div>
                    {/* Show History if toggled */}
                    {showHistory && conversationHistory.length > 0 && (
                      <div className="mb-6">
                        <div className="text-sm font-semibold text-gray-600 dark:text-gray-400 mb-3 border-b border-gray-200 dark:border-gray-600 pb-2">
                          Previous Conversations
                        </div>
                        {conversationHistory.map((item, index) => (
                          <div key={item.id} className="mb-4 opacity-75">
                            <div className="text-xs text-gray-500 dark:text-gray-400 mb-2">
                              Question {index + 1} - {item.timestamp.toLocaleTimeString()}
                            </div>
                            {/* Historical Question */}
                            <div className="flex justify-end mb-2">
                              <div className="bg-blue-400 text-white p-3 rounded-lg max-w-[80%] break-words">
                                {item.question}
                              </div>
                            </div>
                            {/* Historical Answer */}
                            <div className="flex justify-start mb-4">
                              <div className="bg-gray-200 dark:bg-gray-600 text-gray-800 dark:text-gray-100 p-3 rounded-lg max-w-[80%] break-words">
                                <div className="whitespace-pre-wrap">{item.answer}</div>
                                {item.citations && item.citations.length > 0 && (
                                  <div className="mt-3 pt-3 border-t border-gray-400 dark:border-gray-500">
                                    <div className="text-sm font-semibold mb-2">Sources:</div>
                                    <div className="space-y-1">
                                      {item.citations.map((citation, citIndex) => (
                                        <div key={citIndex} className="text-xs">
                                          <span className="font-medium">{citation.title}</span>
                                          {citation.url && (
                                            <span className="text-blue-600 dark:text-blue-400 ml-2">
                                              <a href={citation.url} target="_blank" rel="noopener noreferrer">
                                                View source
                                              </a>
                                            </span>
                                          )}
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                        <div className="border-t border-gray-300 dark:border-gray-600 pt-4 mb-4">
                          <div className="text-sm font-semibold text-gray-600 dark:text-gray-400">
                            Current Conversation
                          </div>
                        </div>
                      </div>
                    )}
                    
                    {/* Current Question */}
                    {currentQuestion && (
                      <div className="flex justify-end mb-4">
                        <div className="bg-blue-500 text-white p-3 rounded-lg max-w-[80%] break-words">
                          {currentQuestion}
                        </div>
                      </div>
                    )}
                    
                    {/* Current Answer */}
                    {(currentAnswer || isSubmitting) && (
                      <div className="flex justify-start mb-4">
                        <div className="bg-gray-100 dark:bg-gray-500 text-gray-800 dark:text-gray-100 p-3 rounded-lg max-w-[80%] break-words">
                          {isSubmitting && !currentAnswer ? (
                            <div className="flex items-center space-x-3">
                              <div className="animate-spin rounded-full h-6 w-6 border-2 border-blue-500 border-t-transparent"></div>
                              <span>FrameLink Assistant</span>
                            </div>
                          ) : (
                            <div>
                              <div className="whitespace-pre-wrap">{currentAnswer}</div>
                              {currentCitations && currentCitations.length > 0 && (
                                <div className="mt-3 pt-3 border-t border-gray-300 dark:border-gray-400">
                                  <div className="text-sm font-semibold mb-2">Sources:</div>
                                  <div className="space-y-1">
                                    {currentCitations.map((citation, index) => (
                                      <div key={index} className="text-xs">
                                        <span className="font-medium">{citation.title}</span>
                                        {citation.url && (
                                          <span className="text-blue-600 dark:text-blue-400 ml-2">
                                            <a href={citation.url} target="_blank" rel="noopener noreferrer">
                                              View source
                                            </a>
                                          </span>
                                        )}
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}  
              </div>
            </div>
          </form>

        </div>
      </div>
    </main>
    </>
  )
}

export default function ContactPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <ContactForm />
    </Suspense>
  )
}
