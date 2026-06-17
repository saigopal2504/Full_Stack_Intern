import React from 'react';

export interface CardData {
  index: number;
  status: 'idle' | 'loading' | 'success' | 'error';
  title?: string;
  concept?: string;
  funFact?: string;
  errorMessage?: string;
}

interface CardProps {
  card: CardData;
  onRetry?: () => void;
  isRetrying?: boolean;
}

export const Card: React.FC<CardProps> = ({ card, onRetry, isRetrying }) => {
  const { index, status, title, concept, funFact, errorMessage } = card;

  // Render Skeleton Loading State
  if (status === 'loading' || status === 'idle') {
    return (
      <div className="learning-card loading-state" id={`card-skeleton-${index}`}>
        <span className="card-badge">Card {index + 1}</span>
        
        <div className="skeleton-title"></div>
        
        <div className="skeleton-concept">
          <div className="skeleton-line long"></div>
          <div className="skeleton-line medium"></div>
          <div className="skeleton-line short"></div>
        </div>

        <div className="typing-indicator">
          <div className="typing-dot"></div>
          <div className="typing-dot"></div>
          <div className="typing-dot"></div>
          <span>AI is drafting card...</span>
        </div>
      </div>
    );
  }

  // Render Error / Failure State
  if (status === 'error') {
    return (
      <div className="learning-card error-border" id={`card-error-${index}`}>
        <span className="card-badge">Card {index + 1}</span>
        
        <div className="card-error-container">
          <div className="error-message-row">
            <span className="error-icon" role="img" aria-label="error">⚠️</span>
            <span className="error-text">{errorMessage || 'Something went wrong while generating this card.'}</span>
          </div>
          
          {onRetry && (
            <button 
              type="button" 
              className="retry-btn" 
              onClick={onRetry}
              disabled={isRetrying}
              id={`retry-btn-${index}`}
            >
              {isRetrying ? (
                <>
                  <span className="status-dot connected"></span>
                  Retrying...
                </>
              ) : (
                <>
                  <span role="img" aria-label="retry">🔄</span>
                  Retry Card
                </>
              )}
            </button>
          )}
        </div>
      </div>
    );
  }

  // Render Success State
  return (
    <div className="learning-card success-border" id={`card-${index}`}>
      <span className="card-badge">Card {index + 1}</span>
      
      {title && <h3 className="card-title">{title}</h3>}
      
      {concept && (
        <div className="concept-block">
          <span className="section-label">Key Concept</span>
          <p className="concept-text">{concept}</p>
        </div>
      )}
      
      {funFact && (
        <div className="funfact-block">
          <span className="funfact-icon" role="img" aria-label="lightbulb">💡</span>
          <div className="funfact-content">
            <span className="funfact-label">Fun Fact</span>
            <p className="funfact-text">{funFact}</p>
          </div>
        </div>
      )}
    </div>
  );
};
export default Card;
