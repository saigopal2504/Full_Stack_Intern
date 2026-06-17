import express from 'express';
import { createServer } from 'http';
import { WebSocketServer } from 'ws';
import dotenv from 'dotenv';
import { GoogleGenerativeAI } from '@google/generative-ai';

dotenv.config();

const port = process.env.PORT || 5000;
const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ server });

// Express routes
app.get('/', (req, res) => {
  res.send('<h3>Ainstein AI Learning Card Generator Backend is running.</h3><p>Access the frontend user interface at: <a href="http://localhost:5173">http://localhost:5173</a></p>');
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok', time: new Date() });
});

// Configure Gemini client
const apiKey = process.env.GEMINI_API_KEY;
let genAI = null;
if (apiKey) {
  try {
    genAI = new GoogleGenerativeAI(apiKey);
    console.log('Gemini AI Client initialized successfully.');
  } catch (error) {
    console.error('Failed to initialize Gemini AI Client:', error.message);
  }
} else {
  console.log('No GEMINI_API_KEY found in environment. Using high-quality local mock generator.');
}

/**
 * Generates card content using Gemini API or local fallback.
 * @param {string} topic 
 * @returns {Promise<Array<{title: string, concept: string, funFact: string}>>}
 */
async function generateLearningCards(topic) {
  if (genAI) {
    try {
      console.log(`Calling Gemini API to generate cards for topic: "${topic}"...`);
      const model = genAI.getGenerativeModel({
        model: 'gemini-1.5-flash',
        generationConfig: {
          responseMimeType: 'application/json',
        },
      });

      const prompt = `Generate exactly 3 learning cards about the topic: "${topic}".
Each learning card must explain a distinct aspect of "${topic}" and must contain:
1. "title": A concise, engaging, and educational card title (e.g., "The Solar Engine", "Gravity's Grip").
2. "concept": Key Concept explanation (exactly 2 to 3 sentences, written clearly for a student or general audience).
3. "funFact": A surprising, interesting, or fun fact related to the card topic.

Respond ONLY with a valid JSON array of objects. Do not include markdown code block wrappers (like \`\`\`json).
Example Format:
[
  {
    "title": "Title of Card 1",
    "concept": "Concept sentence 1. Concept sentence 2.",
    "funFact": "Interesting fact 1."
  },
  ...
]`;

      const result = await model.generateContent(prompt);
      const response = await result.response;
      const text = response.text().trim();
      console.log('Gemini API response text:', text);

      const parsed = JSON.parse(text);
      if (Array.isArray(parsed) && parsed.length >= 3) {
        return parsed.slice(0, 3);
      }
      throw new Error('Response did not match expected structure');
    } catch (error) {
      console.error('Gemini API error, falling back to mock generator:', error.message);
    }
  }

  // Fallback / Mock Generator
  return generateMockCards(topic);
}

/**
 * Mock generator for offline evaluation / fallback
 */
function generateMockCards(topic) {
  console.log(`Generating mock cards for: "${topic}"`);
  const normalized = topic.toLowerCase().trim();

  // Curated knowledge base for popular topics
  const knowledgeBase = {
    photosynthesis: [
      {
        title: 'The Green Factory',
        concept: 'Photosynthesis is the process used by plants, algae, and certain bacteria to harness energy from sunlight. It converts carbon dioxide and water into glucose, which serves as food, and releases oxygen as a byproduct.',
        funFact: 'Without photosynthesis, Earth would not have an oxygen-rich atmosphere, making modern animal and human life impossible.'
      },
      {
        title: 'Chlorophyll: The Solar Panel',
        concept: 'Chlorophyll is a pigment found in plant chloroplasts that absorbs light energy, primarily in the blue and red parts of the spectrum. It is responsible for giving plants their green appearance by reflecting green light.',
        funFact: 'Autumn leaves change color because plants shut down their green-reflecting chlorophyll, revealing other beautiful pigments underneath.'
      },
      {
        title: 'The Dual Reactions',
        concept: 'Photosynthesis occurs in two main phases: the light-dependent reactions and the Calvin cycle. The first phase captures light to create energy-rich molecules, while the second phase uses that energy to build sugars.',
        funFact: 'The Calvin cycle is named after Melvin Calvin, who won a Nobel Prize for tracing the chemical path carbon takes during photosynthesis.'
      }
    ],
    'newtons laws': [
      {
        title: 'Inertia: The Lazy Law',
        concept: "Newton's First Law states that an object at rest will stay at rest, and an object in motion will stay in motion unless acted upon by an external force. This property of resisting changes in motion is called inertia.",
        funFact: 'Seatbelts work because of inertia; when a car stops suddenly, your body wants to keep moving forward at the car\'s previous speed.'
      },
      {
        title: 'F = ma: The Acceleration Rule',
        concept: "Newton's Second Law defines the relationship between acceleration, force, and mass. It states that the acceleration of an object is directly proportional to the force applied, and inversely proportional to its mass.",
        funFact: 'This law explains why pushing an empty shopping cart is incredibly easy compared to pushing one loaded with bricks.'
      },
      {
        title: 'Action and Reaction',
        concept: "Newton's Third Law states that for every action, there is an equal and opposite reaction. Whenever one object exerts a force on another, the second object exerts an equal force back in the opposite direction.",
        funFact: 'Rockets fly by pushing exhaust gases out of their engines backward, which pushes the rocket forward with equal force!'
      }
    ],
    'artificial intelligence': [
      {
        title: 'Neural Networks: Brain Mimics',
        concept: 'Artificial Intelligence often uses neural networks, which are computational systems inspired by the human brain. They consist of layers of interconnected nodes that process inputs to recognize patterns and make predictions.',
        funFact: 'Artificial neural networks do not actually use brain cells; they are purely mathematical equations running on computer hardware!'
      },
      {
        title: 'Machine Learning: Self-Taught Code',
        concept: 'Machine Learning is a subset of AI that allows systems to automatically learn and improve from experience without being explicitly programmed. Instead of writing rigid rules, developers feed algorithms large datasets to learn from.',
        funFact: 'Machine learning powers the recommendations you see on streaming sites like Netflix and shopping platforms like Amazon.'
      },
      {
        title: 'Large Language Models (LLMs)',
        concept: 'LLMs are advanced AI systems trained on massive libraries of text to understand and generate human-like language. They predict the most likely next word in a sequence, allowing them to write essays, debug code, and hold conversations.',
        funFact: 'The first primitive chatbot, ELIZA, was created in 1966 and could mimic a psychotherapist using simple pattern matching!'
      }
    ]
  };

  // Check if topic is in knowledge base
  for (const key in knowledgeBase) {
    if (normalized.includes(key)) {
      return knowledgeBase[key];
    }
  }

  // Dynamic dynamic generator for any generic topic
  const capitalizedTopic = topic.charAt(0).toUpperCase() + topic.slice(1);
  return [
    {
      title: `Introduction to ${capitalizedTopic}`,
      concept: `Learning about ${capitalizedTopic} reveals the foundational principles that govern this subject. Understanding these core concepts is essential to exploring how it interacts with other disciplines.`,
      funFact: `Did you know that research in ${capitalizedTopic} is constantly expanding, revealing new insights and theories every single year?`
    },
    {
      title: `Core Mechanisms of ${capitalizedTopic}`,
      concept: `The mechanisms behind ${capitalizedTopic} operate through structured rules and functions. By analyzing these processes, scientists and educators can predict outcomes and build useful systems.`,
      funFact: `Many modern technological tools have been specifically designed to optimize or study ${capitalizedTopic} in real-world scenarios.`
    },
    {
      title: `The Future of ${capitalizedTopic}`,
      concept: `As research progresses, the application of ${capitalizedTopic} is opening up exciting new horizons. Future innovations will likely leverage these concepts to solve some of our most pressing global challenges.`,
      funFact: `Some futurists predict that advancements in ${capitalizedTopic} will reshape standard industry practices in the next decade!`
    }
  ];
}

// WebSocket Connection Handler
wss.on('connection', (ws) => {
  console.log('Client connected via WebSocket.');

  // Keep track of cards generated for this session to support retry on same connection
  let sessionCards = [];
  let currentTopic = '';

  ws.on('message', async (message) => {
    try {
      const parsed = JSON.parse(message);
      console.log('Received WebSocket message:', parsed);

      const { type, payload } = parsed;

      if (type === 'START_GENERATION') {
        const { topic, failureMode } = payload;
        currentTopic = topic;

        // Send confirmation that generation has started
        ws.send(JSON.stringify({
          type: 'GENERATION_STARTED',
          payload: { totalCards: 3 }
        }));

        // Generate cards (mock or real Gemini API)
        try {
          sessionCards = await generateLearningCards(topic);
        } catch (err) {
          console.error('Failed to generate cards:', err);
          ws.send(JSON.stringify({
            type: 'CARD_ERROR',
            payload: { index: 0, message: 'Failed to generate learning content.' }
          }));
          return;
        }

        // Stream cards one-by-one with delays
        // Card 1
        await delay(1200);
        if (ws.readyState !== ws.OPEN) return;
        ws.send(JSON.stringify({
          type: 'CARD_STREAM',
          payload: { index: 0, ...sessionCards[0] }
        }));

        // Card 2
        await delay(1500);
        if (ws.readyState !== ws.OPEN) return;
        ws.send(JSON.stringify({
          type: 'CARD_STREAM',
          payload: { index: 1, ...sessionCards[1] }
        }));

        // Card 3
        await delay(1500);
        if (ws.readyState !== ws.OPEN) return;

        if (failureMode) {
          console.log('Simulating Card 3 failure...');
          ws.send(JSON.stringify({
            type: 'CARD_ERROR',
            payload: {
              index: 2,
              message: 'Failed to generate Card 3 due to a simulated API timeout. Please click Retry.'
            }
          }));
        } else {
          ws.send(JSON.stringify({
            type: 'CARD_STREAM',
            payload: { index: 2, ...sessionCards[2] }
          }));

          // Send complete message
          await delay(500);
          if (ws.readyState !== ws.OPEN) return;
          ws.send(JSON.stringify({
            type: 'GENERATION_COMPLETE',
            payload: { message: 'All learning cards generated successfully!' }
          }));
        }
      }

      else if (type === 'RETRY_CARD') {
        const { cardIndex } = payload;
        console.log(`Received RETRY_CARD for index: ${cardIndex}`);

        if (cardIndex === 2 && sessionCards.length >= 3) {
          // Send simulated retry delay
          await delay(1200);
          if (ws.readyState !== ws.OPEN) return;

          // Send the card successfully
          ws.send(JSON.stringify({
            type: 'CARD_STREAM',
            payload: { index: 2, ...sessionCards[2] }
          }));

          // Send completion
          await delay(500);
          if (ws.readyState !== ws.OPEN) return;
          ws.send(JSON.stringify({
            type: 'GENERATION_COMPLETE',
            payload: { message: 'Card 3 retried and generated successfully!' }
          }));
        } else {
          ws.send(JSON.stringify({
            type: 'CARD_ERROR',
            payload: {
              index: cardIndex,
              message: 'Could not retry. Missing card session data.'
            }
          }));
        }
      }

    } catch (error) {
      console.error('Error handling WebSocket message:', error);
      ws.send(JSON.stringify({
        type: 'ERROR',
        payload: { message: 'Invalid message format or server error.' }
      }));
    }
  });

  ws.on('close', () => {
    console.log('Client disconnected.');
  });
});

// Helper delay function
function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Start the HTTP & WebSocket server
server.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`);
  console.log(`WebSocket server is listening on ws://localhost:${port}`);
});
