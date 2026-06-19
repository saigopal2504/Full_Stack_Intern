import { useState, useEffect, useRef, type FormEvent } from 'react';
import Card, { type CardData } from './components/Card';

function App() {
  // UI states
  const [topic, setTopic] = useState('');
  const [failureMode, setFailureMode] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);
  const [completionMessage, setCompletionMessage] = useState<string | null>(null);
  
  // Cards state: stores the stream of generated cards
  const [cards, setCards] = useState<CardData[]>([]);

  // WebSocket reference
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);

  // Initialize WebSocket connection
  const connectWebSocket = () => {
    // Clear any existing reconnect timers
    if (reconnectTimerRef.current) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }

    // Determine WebSocket URL based on environment
    let wsUrl: string;
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
      // Local development
      wsUrl = `ws://localhost:5000`;
    } else {
      // Production on Railway - use the backend service domain
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      wsUrl = `${protocol}//fullstackintern-production-b769.up.railway.app`;
    }
    
    console.log(`Connecting to WebSocket at: ${wsUrl}`);
    const socket = new WebSocket(wsUrl);
    wsRef.current = socket;

    socket.onopen = () => {
      console.log('WebSocket connected successfully.');
      setIsConnected(true);
    };

    socket.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        console.log('Received message from backend:', message);
        const { type, payload } = message;

        switch (type) {
          case 'GENERATION_STARTED':
            // Backend acknowledged the request
            setIsGenerating(true);
            setCompletionMessage(null);
            // Initialize with the first card loading
            setCards([{ index: 0, status: 'loading' }]);
            break;

          case 'CARD_STREAM':
            const cardPayload = payload;
            const updatedCard: CardData = {
              index: cardPayload.index,
              status: 'success',
              title: cardPayload.title,
              concept: cardPayload.concept,
              funFact: cardPayload.funFact,
            };

            setCards((prevCards) => {
              // Create copies of current cards
              const nextCards = [...prevCards];
              // Update the current index
              nextCards[cardPayload.index] = updatedCard;

              // If this isn't the final card, place the next card in loading state
              if (cardPayload.index < 2) {
                const nextIndex = cardPayload.index + 1;
                nextCards[nextIndex] = {
                  index: nextIndex,
                  status: 'loading',
                };
              }
              return nextCards;
            });

            // Turn off retrying spinner if this card was index 2
            if (cardPayload.index === 2) {
              setIsRetrying(false);
            }
            break;

          case 'CARD_ERROR':
            const errorPayload = payload;
            setCards((prevCards) => {
              const nextCards = [...prevCards];
              nextCards[errorPayload.index] = {
                index: errorPayload.index,
                status: 'error',
                errorMessage: errorPayload.message,
              };
              return nextCards;
            });
            setIsGenerating(false);
            setIsRetrying(false);
            break;

          case 'GENERATION_COMPLETE':
            setCompletionMessage(payload.message || 'Generation finished!');
            setIsGenerating(false);
            setIsRetrying(false);
            break;

          case 'ERROR':
            console.error('Server error received:', payload.message);
            setIsGenerating(false);
            setIsRetrying(false);
            break;
            
          default:
            console.warn('Unknown message type:', type);
        }
      } catch (err) {
        console.error('Error parsing WebSocket message:', err);
      }
    };

    socket.onclose = () => {
      console.log('WebSocket connection closed. Attempting reconnect...');
      setIsConnected(false);
      setIsGenerating(false);
      setIsRetrying(false);
      // Attempt reconnection after 3 seconds
      reconnectTimerRef.current = window.setTimeout(connectWebSocket, 3000);
    };

    socket.onerror = (error) => {
      console.error('WebSocket error:', error);
      socket.close();
    };
  };

  useEffect(() => {
    connectWebSocket();

    return () => {
      if (wsRef.current) {
        // Remove reconnect policy and close
        wsRef.current.onclose = null;
        wsRef.current.close();
      }
      if (reconnectTimerRef.current) {
        window.clearTimeout(reconnectTimerRef.current);
      }
    };
  }, []);

  // Send Start Generation command
  const handleGenerate = (e: FormEvent) => {
    e.preventDefault();
    if (!isConnected) {
      alert('WebSocket is currently disconnected. Attempting to reconnect, please wait.');
      return;
    }
    if (!topic.trim()) return;

    // Reset card views and start generating
    setCards([]);
    setCompletionMessage(null);
    setIsGenerating(true);

    const startMsg = {
      type: 'START_GENERATION',
      payload: {
        topic: topic.trim(),
        failureMode: failureMode,
      },
    };

    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(startMsg));
    } else {
      console.error('WebSocket is not in OPEN state.');
      setIsGenerating(false);
    }
  };

  // Retry Card 3 over the same connection
  const handleRetryCard3 = () => {
    if (!isConnected) {
      alert('WebSocket is currently disconnected. Cannot retry.');
      return;
    }

    setIsRetrying(true);

    // Transition card 3 back to loading
    setCards((prevCards) => {
      const nextCards = [...prevCards];
      if (nextCards[2]) {
        nextCards[2] = {
          index: 2,
          status: 'loading',
        };
      }
      return nextCards;
    });

    const retryMsg = {
      type: 'RETRY_CARD',
      payload: {
        topic: topic.trim(),
        cardIndex: 2,
      },
    };

    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(retryMsg));
    } else {
      console.error('WebSocket is not in OPEN state.');
      setIsRetrying(false);
    }
  };

  return (
    <div className="app-container">
      {/* Header */}
      <header className="app-header">
        <h1 className="logo-text">Ainstein AI</h1>
        <p className="subtitle-text">Interactive learning cards streamed instantly by artificial intelligence.</p>
      </header>

      {/* Connection status bar */}
      <div className="status-bar">
        <div className="connection-status">
          <span className={`status-dot ${isConnected ? 'connected' : 'disconnected'}`}></span>
          <span className={`status-text ${isConnected ? 'connected' : ''}`}>
            {isConnected ? 'Connection Stable' : 'Connecting to Server...'}
          </span>
        </div>
        <div className="connection-status">
          <span className="status-text">Stack: Node.js + React + ws</span>
        </div>
      </div>

      {/* Control panel for generation */}
      <section className="control-panel">
        <form onSubmit={handleGenerate} className="input-group">
          <label htmlFor="topic-input" className="input-label">What topic do you want to learn?</label>
          <div className="input-row">
            <input
              type="text"
              id="topic-input"
              className="topic-input"
              placeholder="e.g. Photosynthesis, Newton's Laws, Quantum Computing..."
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              disabled={isGenerating || isRetrying}
              required
            />
            <button
              type="submit"
              className="generate-btn"
              disabled={isGenerating || isRetrying || !topic.trim() || !isConnected}
              id="generate-btn"
            >
              {isGenerating ? 'Generating...' : 'Generate Cards'}
            </button>
          </div>
        </form>

        {/* Success / Failure Scenario Switch */}
        <div className="toggle-row">
          <div className="toggle-info">
            <span className="toggle-title">Evaluation Mode</span>
            <span className="toggle-desc">
              Toggle failure mode to test the custom WebSocket error and retry flow.
            </span>
          </div>

          <div 
            className={`toggle-switch ${failureMode ? 'failure-active' : 'success-active'}`}
            onClick={() => !isGenerating && !isRetrying && setFailureMode(!failureMode)}
            role="switch"
            aria-checked={failureMode}
            tabIndex={0}
            id="mode-toggle"
            aria-label="Evaluation Mode Toggle"
          >
            <div className="toggle-option-bg"></div>
            <div className="toggle-labels">
              <span className="toggle-label success">Success</span>
              <span className="toggle-label failure">Failure</span>
            </div>
          </div>
        </div>
      </section>

      {/* Cards stream output */}
      {cards.length > 0 && (
        <section className="cards-container" id="cards-container">
          {cards.map((card) => (
            <Card
              key={card.index}
              card={card}
              onRetry={card.index === 2 ? handleRetryCard3 : undefined}
              isRetrying={isRetrying}
            />
          ))}
        </section>
      )}

      {/* Completion Toast banner */}
      {completionMessage && (
        <div className="completion-banner" id="completion-banner">
          <span className="completion-icon" role="img" aria-label="celebration">🎉</span>
          <span className="completion-title">Topic Completed</span>
          <span className="completion-desc">{completionMessage}</span>
        </div>
      )}
    </div>
  );
}

export default App;

