=# GenAI Stack: Chat With AI

GenAI Stack is a full-stack application built as assignment.


## Screenshots

<div align="center">

![Main Interface](./frontend/public/01.png)

![Main Interface](./frontend/public/zz.png)

![Main Interface](./frontend/public/yy.png)

</div>



The application features a clean interface for interacting with the GenAI Stack chat system.


## Tech Stack

### Frontend

  - **React.js**
  - **Shadcn/ui**
  - **React Flow**

### Backend
  - **FastAPI**
  - **PostgreSQL**
  - **PineCone**
  - **OpenAI Embeddings**
  - **LLMs**:
      - **OpenAI GPT**
  - **Web Search Tool**:
      - **SerpAPI**
  - **Text Extraction**:
      - **PyMuPDF**


## Features
### Core Features

- **Complete Implementation**:  Implemented as per given Figma file with backend as per required tech stack.


#### Tech Stack Requirements

- **Frontend**: React.js
- **Backend**: FastAPI
- **Database**: PostgreSQL
- **Drag & Drop Library**: React Flow
- **Vector Store**: Pinecone
- **Embedding Model**: OpenAI Embeddings
- **LLM**: OpenAI GPT
- **Web Search Tool**: SerpAPI
- **Text Extraction**: PyMuPDF

#### Chat with Stack

- **Interactive Chat Interface**: Users can enter queries through chat interface.
- **Workflow Processing**: Each query follows a structured workflow:

  ```
  User Query → (Optional) Knowledge Base → LLM Engine → Output
  ```
- **Final Responses**: Final responses are displayed in the chat interface.


## Installation and Setup

### Prerequisites

  - Node.js 
  - Python 3.8+
  - PostgreSQL database instance 

### Backend Setup

**Backend Setup**:

Follow the steps:

```bash
# Clone the repository
git clone https://github.com/abhishekcse9/GenAI-Stack
cd genai-stack/backend

# Create a virtual environment
python -m venv venv
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Create .env file with your configuration
cat > .env << EOF
SERPAPI_KEY=""
DATABASE_URL=""
PINECONE_API_KEY=""
EOF


# Start the backend server
uvicorn main:app --reload
# or alternatively: python main.py
```

The backend will be running at `http://localhost:8000`.

### Frontend Setup

1.  **Navigate to the frontend directory**:

```bash
# Navigate to the frontend directory
cd frontend

# Install dependencies
npm install

# Start the frontend application
npm run dev
```

2.  **Configuration**:
    Update the API URL in `src/lib/constants.ts` to point to your backend server.

```typescript
export const API_URL = 'http://localhost:8000';
```
    The frontend will be running at `http://localhost:3000`.





##  Deployment

Backend contains DockerFile and fly.io configuration files.
