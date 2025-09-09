# Backend Configuration

This is the backend folder configuration for the GenAI Stack application.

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


##  Deployment

Backend contains DockerFile and fly.io configuration files.

### Fly.io Deployment

```bash
curl -L https://fly.io/install.sh | sh
fly auth login

fly launch
fly deploy

fly secrets set SERPAPI_KEY=""
fly secrets set DATABASE_URL="" 
fly secrets set PINECONE_API_KEY=""
```
