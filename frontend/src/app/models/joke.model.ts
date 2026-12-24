export interface Joke {
  title: string;
  content: string;
  rating: string;
}

export interface SavedJoke {
  id: number;
  title: string;
  content: string;
  rating: string;
  date: string;
}

export interface SavedJokeSlice {
  content: SavedJoke[];
  first?: boolean;
  last: boolean;
  number: number;
  size?: number;
  numberOfElements?: number;
  empty?: boolean;
}

export type AppTabId = 'stream' | 'jokes' | 'database' | 'chatbot';

export interface ChatRequest {
  sessionId: string;
  message: string;
}

export interface ChatMessage {
  id: string;
  role: string;
  content: string;
  timestamp: string;
}

export type StreamStatus =
  | 'idle'
  | 'connecting'
  | 'streaming'
  | 'completed'
  | 'cancelled'
  | 'error';

export interface StreamEventLog {
  id: number;
  timestamp: string;
  chunk: string;
  rawFrame: string;
}

export type JokeEndpointId =
  | 'simple_joke'
  | 'tehe_joke'
  | 'feedback_joke'
  | 'story_joke'
  | 'theme_joke'
  | 'rated_joke';
