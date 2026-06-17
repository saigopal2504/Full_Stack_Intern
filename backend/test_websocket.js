import WebSocket from 'ws';

const WS_URL = 'ws://localhost:5000';

async function runTests() {
  console.log('=== STARTING WEBSOCKET PROTOCOL INTEGRATION TESTS ===\n');

  try {
    await testSuccessMode();
    console.log('\n-----------------------------------------------\n');
    await testFailureAndRetryMode();
    console.log('\n=== ALL TESTS PASSED SUCCESSFULLY! ===');
    process.exit(0);
  } catch (error) {
    console.error('\n❌ TEST SUITE FAILED:', error);
    process.exit(1);
  }
}

function testSuccessMode() {
  return new Promise((resolve, reject) => {
    console.log('🧪 Testing Success Mode (failureMode = false)...');
    const ws = new WebSocket(WS_URL);
    const receivedEvents = [];

    ws.on('open', () => {
      console.log('Connected to server. Sending START_GENERATION...');
      ws.send(JSON.stringify({
        type: 'START_GENERATION',
        payload: {
          topic: 'Photosynthesis',
          failureMode: false
        }
      }));
    });

    ws.on('message', (data) => {
      const msg = JSON.parse(data);
      console.log(`📥 Received: ${msg.type}`, msg.payload);
      receivedEvents.push(msg);

      if (msg.type === 'GENERATION_COMPLETE') {
        // Run assertions
        try {
          assert(receivedEvents.length === 5, `Expected 5 events, got ${receivedEvents.length}`);
          assert(receivedEvents[0].type === 'GENERATION_STARTED', 'Event 0 should be GENERATION_STARTED');
          
          assert(receivedEvents[1].type === 'CARD_STREAM' && receivedEvents[1].payload.index === 0, 'Event 1 should be Card index 0');
          assert(receivedEvents[1].payload.title !== undefined, 'Card 0 should have a title');
          
          assert(receivedEvents[2].type === 'CARD_STREAM' && receivedEvents[2].payload.index === 1, 'Event 2 should be Card index 1');
          
          assert(receivedEvents[3].type === 'CARD_STREAM' && receivedEvents[3].payload.index === 2, 'Event 3 should be Card index 2');
          
          assert(receivedEvents[4].type === 'GENERATION_COMPLETE', 'Event 4 should be GENERATION_COMPLETE');
          
          console.log('✅ Success Mode Test Passed!');
          ws.close();
          resolve();
        } catch (err) {
          ws.close();
          reject(err);
        }
      }
    });

    ws.on('error', reject);
  });
}

function testFailureAndRetryMode() {
  return new Promise((resolve, reject) => {
    console.log('🧪 Testing Failure and Retry Mode (failureMode = true)...');
    const ws = new WebSocket(WS_URL);
    const receivedEvents = [];
    let failureOccurred = false;

    ws.on('open', () => {
      console.log('Connected to server. Sending START_GENERATION...');
      ws.send(JSON.stringify({
        type: 'START_GENERATION',
        payload: {
          topic: "Newton's Laws",
          failureMode: true
        }
      }));
    });

    ws.on('message', (data) => {
      const msg = JSON.parse(data);
      console.log(`📥 Received: ${msg.type}`, msg.payload);
      receivedEvents.push(msg);

      // Part 1: Verify it streams cards 1 & 2, then fails on 3
      if (msg.type === 'CARD_ERROR') {
        try {
          assert(msg.payload.index === 2, 'Card error should happen at index 2 (Card 3)');
          assert(receivedEvents.length === 4, `Expected 4 events before failure, got ${receivedEvents.length}`);
          assert(receivedEvents[0].type === 'GENERATION_STARTED', 'Event 0 should be GENERATION_STARTED');
          assert(receivedEvents[1].type === 'CARD_STREAM' && receivedEvents[1].payload.index === 0, 'Event 1 should be Card index 0');
          assert(receivedEvents[2].type === 'CARD_STREAM' && receivedEvents[2].payload.index === 1, 'Event 2 should be Card index 1');
          
          console.log('✅ Part 1: Failure flow verified. Sending RETRY_CARD over same connection...');
          failureOccurred = true;

          // Send retry command
          ws.send(JSON.stringify({
            type: 'RETRY_CARD',
            payload: {
              topic: "Newton's Laws",
              cardIndex: 2
            }
          }));
        } catch (err) {
          ws.close();
          reject(err);
        }
      }

      // Part 2: Verify retry streams card 3 and completes
      if (msg.type === 'GENERATION_COMPLETE' && failureOccurred) {
        try {
          const postRetryEvents = receivedEvents.slice(4);
          assert(postRetryEvents.length === 2, `Expected 2 events after retry, got ${postRetryEvents.length}`);
          assert(postRetryEvents[0].type === 'CARD_STREAM' && postRetryEvents[0].payload.index === 2, 'First event after retry should be Card index 2 stream');
          assert(postRetryEvents[0].payload.title !== undefined, 'Card 2 should have valid mock/AI data');
          assert(postRetryEvents[1].type === 'GENERATION_COMPLETE', 'Second event after retry should be GENERATION_COMPLETE');

          console.log('✅ Part 2: Retry flow verified successfully!');
          ws.close();
          resolve();
        } catch (err) {
          ws.close();
          reject(err);
        }
      }
    });

    ws.on('error', reject);
  });
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message || 'Assertion failed');
  }
}

runTests();
