from fastapi import FastAPI, HTTPException, Depends, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Dict, Any, Optional
from sqlalchemy import create_engine, Column, String, Text, DateTime
from sqlalchemy.dialects.postgresql import UUID as PGUUID
from sqlalchemy.orm import declarative_base, sessionmaker, Session
from sqlalchemy.pool import NullPool
from sqlalchemy.exc import OperationalError
from uuid import UUID
import uuid
from datetime import datetime
import logging
import traceback
import openai
from pinecone import Pinecone, ServerlessSpec
import PyPDF2
import io
import os
from serpapi import GoogleSearch
import numpy as np
import time

from models import (
    Base, Workflow, UploadedFile,
    WorkflowResponse, WorkflowCreate,
    NodeData, EdgeData, BuildStackRequest,
    ValidationResult, ProcessingResult, WorkflowData
)

from constants import (
    SERPAPI_KEY, DATABASE_URL, PINECONE_API_KEY
)

# --- Configure logging --- 
logging.basicConfig(
   level=logging.DEBUG,
   format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
   handlers=[
       logging.FileHandler('workflow.log'),
       logging.StreamHandler()
   ]
)
logger = logging.getLogger(__name__)

app = FastAPI(title="Workflow Processing API", debug=True)

# --- Enable CORS ---
app.add_middleware(
   CORSMiddleware,
   allow_origins=["*"],
   allow_credentials=True,
   allow_methods=["*"],
   allow_headers=["*"],
)

# --- DATABASE SETUP ---

engine = create_engine(
    DATABASE_URL,
    poolclass=NullPool,
    pool_pre_ping=True,
    pool_recycle=300,
    connect_args={
        "sslmode": "require",
        "connect_timeout": 10,
    }
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

def create_tables():
    Base.metadata.create_all(bind=engine)


# --- DB SESSION DEPENDENCY ---
def get_db():
    """Creates and yields a database session with error handling and automatic cleanup."""
    database = SessionLocal()
    try:
        yield database
    except OperationalError:
        database.rollback()
        raise
    finally:
        database.close()


# --- STARTUP EVENT ---
@app.on_event("startup")
async def startup_event():
    """Initialize database tables and log startup status on application startup."""
    """Initialize database tables and log startup status"""
    try:
        create_tables()
        print("Database tables created successfully")
    except Exception as e:
        print(f"Error creating tables: {e}")


# --- Initialize Pinecone --- 
logger.info("Initializing Pinecone client...")
pc = Pinecone(api_key = PINECONE_API_KEY)

# --- Create or connect to index --- 
INDEX_NAME = "knowledge-base"
index = None



def initialize_pinecone_index():
   """Initialize Pinecone index for vector storage, creating if not exists."""
   global index
   try:
       logger.info(f"Initializing Pinecone index: {INDEX_NAME}")
       existing_indexes = pc.list_indexes()
       index_names = [idx['name'] for idx in existing_indexes.indexes]
       logger.debug(f"Existing indexes: {index_names}")
       
       if INDEX_NAME not in index_names:
           logger.info(f"Creating new Pinecone index: {INDEX_NAME}")
           pc.create_index(
               name=INDEX_NAME,
               dimension=1536,  
               metric='cosine',
               spec=ServerlessSpec(
                   cloud='aws',
                   region='us-east-1'
               )
           )

           logger.info("Waiting for index to be ready...")
           time.sleep(10)
       
       index = pc.Index(INDEX_NAME)
       logger.info(f"Successfully connected to Pinecone index: {INDEX_NAME}")
       
   except Exception as e:
       logger.error(f"Error initializing Pinecone: {str(e)}")
       logger.error(traceback.format_exc())
       index = None


initialize_pinecone_index()



def get_file_content_from_db(filename: str) -> Dict[str, Any]:
    """Retrieve file content from database by filename"""
    db = SessionLocal()
    try:
        db_file = db.query(UploadedFile).filter(UploadedFile.filename == filename).first()
        if db_file:
            return {
                'filename': db_file.filename,
                'text_content': db_file.text_content,
                'content_type': db_file.content_type,
                'file_id': str(db_file.id)
            }
        return None
    finally:
        db.close()


async def prepare_knowledge_base(node: NodeData) -> Dict[str, Any]:
    """Prepare knowledge base processing during build validation"""
    logger.info(f"Preparing knowledge base for node: {node.id}")
    
    try:
        node_data = node.inputData if node.inputData else node.data
        api_key = node_data.get('apiKey', '') if node_data else ''
        file_info = node_data.get('uploadedFile', {}) if node_data else {}
        embedding_model = node_data.get('embeddingModel', 'text-embedding-3-small') if node_data else 'text-embedding-3-small'
        
        filename = file_info.get('name', '') if file_info else ''
        
        if not filename:
            return {"success": False, "error": "No file provided"}
        
        file_data = get_file_content_from_db(filename)
        if not file_data:
            return {"success": False, "error": f"File '{filename}' not found. Please upload first."}
        
        text_content = file_data['text_content']
        
        if not text_content or text_content.startswith("Error"):
            return {"success": False, "error": f"Could not extract content from file '{filename}'"}
        
        embeddings = get_openai_embeddings(text_content, api_key)
        if not embeddings:
            return {"success": False, "error": "Failed to generate embeddings"}
        
        prep_id = f"kb_{node.id}_{int(time.time())}"
        
        doc_id = f"prepared_{prep_id}"
        store_success = store_embeddings(text_content, embeddings, doc_id)
        
        if store_success:
            prepared_knowledge_bases[prep_id] = {
                'node_id': node.id,
                'filename': filename,
                'doc_id': doc_id,
                'text_content': text_content,
                'embedding_model': embedding_model,
                'prepared_at': datetime.now().isoformat(),
                'ready': True
            }
            
            logger.info(f"Knowledge base prepared successfully: {prep_id}")
            return {
                "success": True, 
                "preparation_id": prep_id,
                "doc_id": doc_id,
                "text_length": len(text_content)
            }
        else:
            return {"success": False, "error": "Failed to store embeddings"}
            
    except Exception as e:
        logger.error(f"Error preparing knowledge base: {str(e)}")
        return {"success": False, "error": str(e)}
     
     
def process_knowledge_node(node: NodeData, query: str, preparation_id: Optional[str] = None) -> Dict[str, Any]:
    """Process knowledge base node with optional prepared knowledge base"""
    logger.info(f"Processing knowledge node: {node.id}")
    
    try:
        node_data = node.inputData if node.inputData else node.data
        api_key = node_data.get('apiKey', '') if node_data else ''
        file_info = node_data.get('uploadedFile', {}) if node_data else {}
        embedding_model = node_data.get('embeddingModel', 'text-embedding-3-small') if node_data else 'text-embedding-3-small'
        filename = file_info.get('name', '') if file_info else ''
        
        if not api_key:
            logger.error("No API key provided for knowledge base processing")
            return {
                'context': 'ERROR: No API key provided for embeddings',
                'processed': False,
                'node_id': node.id,
                'type': 'knowledge'
            }
        
        prepared_kb = None
        if preparation_id and preparation_id in prepared_knowledge_bases:
            prepared_kb = prepared_knowledge_bases[preparation_id]
            logger.info(f"Using prepared knowledge base: {preparation_id}")
        
        if prepared_kb and prepared_kb.get('node_id') == node.id and prepared_kb.get('ready'):
            logger.info("Retrieving context from prepared knowledge base")
            context = retrieve_context_prepared(query, api_key, preparation_id)
            
            if context:
                return {
                    'context': context,
                    'file_processed': prepared_kb['filename'],
                    'embedding_model': embedding_model,
                    'text_length': len(prepared_kb['text_content']),
                    'used_prepared': True,
                    'preparation_id': preparation_id,
                    'processed': True,
                    'node_id': node.id,
                    'type': 'knowledge'
                }
        
        logger.info("No prepared knowledge base available, processing normally")
        
        if not filename:
            error_msg = "ERROR: No file uploaded for knowledge base processing"
            logger.error(error_msg)
            return {
                'context': error_msg,
                'processed': False,
                'node_id': node.id,
                'type': 'knowledge'
            }
        
        file_data = get_file_content_from_db(filename)
        if file_data:
            text_content = file_data['text_content']
            logger.info(f"Retrieved file content from database: {len(text_content)} characters")
        else:
            error_msg = f"ERROR: File '{filename}' not found in database. Please upload the file first."
            logger.error(error_msg)
            return {
                'context': error_msg,
                'processed': False,
                'node_id': node.id,
                'type': 'knowledge'
            }
        
        if not text_content or text_content.startswith("Error"):
            error_msg = f"ERROR: Could not extract content from file '{filename}'"
            logger.error(error_msg)
            return {
                'context': error_msg,
                'processed': False,
                'node_id': node.id,
                'type': 'knowledge'
            }
        
        logger.debug(f"Text content length: {len(text_content)} characters")
        embeddings = get_openai_embeddings(text_content, api_key)
        
        if embeddings:
            doc_id = f"doc_{filename}_{int(time.time())}"
            store_success = store_embeddings(text_content, embeddings, doc_id)
            
            if store_success:
                context = retrieve_context(query, api_key)
                if not context:
                    logger.warning("No relevant context found in embeddings, using full text")
                    context = text_content[:2000] + "..." if len(text_content) > 2000 else text_content
            else:
                logger.warning("Failed to store embeddings, using original text")
                context = text_content[:2000] + "..." if len(text_content) > 2000 else text_content
        else:
            logger.warning("Failed to generate embeddings, using original text")
            context = text_content[:2000] + "..." if len(text_content) > 2000 else text_content
        
        logger.info(f"Knowledge processing completed for node {node.id}")
        return {
            'context': context,
            'file_processed': filename,
            'embedding_model': embedding_model,
            'text_length': len(text_content),
            'used_prepared': False,
            'processed': True,
            'node_id': node.id,
            'type': 'knowledge'
        }
        
    except Exception as e:
        error_msg = f'ERROR: Error processing knowledge base: {str(e)}'
        logger.error(error_msg)
        return {
            'context': error_msg,
            'processed': False,
            'node_id': node.id,
            'type': 'knowledge'
        }



def extract_text_from_pdf(file_content: bytes) -> str:
   """Extract text from PDF file"""
   try:
       logger.info("Extracting text from PDF...")
       pdf_reader = PyPDF2.PdfReader(io.BytesIO(file_content))
       text = ""
       for i, page in enumerate(pdf_reader.pages):
           page_text = page.extract_text()
           text += page_text + "\n"
           logger.debug(f"Extracted text from page {i+1}: {len(page_text)} characters")
       
       logger.info(f"Successfully extracted {len(text)} characters from PDF")
       return text.strip()
   except Exception as e:
       logger.error(f"Error extracting PDF text: {str(e)}")
       logger.error(traceback.format_exc())
       return f"Error extracting PDF text: {str(e)}"


def extract_text_from_txt(file_content: bytes) -> str:
   """Extract text from TXT file"""
   try:
       logger.info("Extracting text from TXT file...")
       text = file_content.decode('utf-8')
       logger.info(f"Successfully extracted {len(text)} characters from TXT file")
       return text.strip()
   except UnicodeDecodeError:
       try:
           text = file_content.decode('latin-1')
           logger.info(f"Successfully extracted {len(text)} characters from TXT file (latin-1)")
           return text.strip()
       except Exception as e:
           logger.error(f"Error extracting TXT text: {str(e)}")
           return f"Error extracting TXT text: {str(e)}"
   except Exception as e:
       logger.error(f"Error extracting TXT text: {str(e)}")
       logger.error(traceback.format_exc())
       return f"Error extracting TXT text: {str(e)}"


def get_openai_embeddings(text: str, api_key: str) -> List[float]:
   """Generate embeddings using OpenAI"""
   try:
       logger.info("Generating OpenAI embeddings...")
       client = openai.OpenAI(api_key=api_key)
       response = client.embeddings.create(
           model="text-embedding-3-small",
           input=text[:8000]  
       )
       logger.info("Successfully generated embeddings")
       return response.data[0].embedding
   except Exception as e:
       logger.error(f"Error generating embeddings: {str(e)}")
       logger.error(traceback.format_exc())
       return []

def store_embeddings(text: str, embeddings: List[float], doc_id: str):
   """Store embeddings in Pinecone"""
   global index
   if not index:
       logger.warning("Pinecone index not available")
       return False
       
   try:
       logger.info(f"Storing embeddings for document: {doc_id}")
       chunk_size = 500
       chunks = [text[i:i+chunk_size] for i in range(0, len(text), chunk_size)]
       logger.debug(f"Created {len(chunks)} chunks for storage")
       
       vectors_to_upsert = []
       for i, chunk in enumerate(chunks):
           vectors_to_upsert.append({
               "id": f"{doc_id}_chunk_{i}",
               "values": embeddings,
               "metadata": {"text": chunk, "doc_id": doc_id}
           })
       
       index.upsert(vectors=vectors_to_upsert)
       logger.info(f"Successfully stored {len(vectors_to_upsert)} vectors in Pinecone")
       return True
   except Exception as e:
       logger.error(f"Error storing embeddings: {str(e)}")
       logger.error(traceback.format_exc())
       return False

def retrieve_context(query: str, api_key: str, top_k: int = 3) -> str:
   """Retrieve relevant context from vector store"""
   global index
   if not index:
       logger.warning("Pinecone index not available for retrieval")
       return ""
       
   try:
       logger.info(f"Retrieving context for query: {query[:100]}...")
       query_embeddings = get_openai_embeddings(query, api_key)
       if not query_embeddings:
           logger.warning("Could not generate query embeddings")
           return ""
       
       search_results = index.query(
           vector=query_embeddings,
           top_k=top_k,
           include_metadata=True
       )
       
       context_chunks = []
       for match in search_results.matches:
           logger.debug(f"Match score: {match.score}")
           if match.score > 0.7:  
               context_chunks.append(match.metadata.get("text", ""))
       
       context = "\n".join(context_chunks)
       logger.info(f"Retrieved context with {len(context)} characters")
       return context
   except Exception as e:
       logger.error(f"Error retrieving context: {str(e)}")
       logger.error(traceback.format_exc())
       return ""



def get_web_search_results(query: str, num_results: int = 3) -> str:
   """Get web search results using SerpAPI"""
   try:
       logger.info(f"Performing web search for: {query[:100]}...")
       params = {
           "api_key": SERPAPI_KEY,
           "engine": "google",
           "q": query,
           "location": "United States",
           "google_domain": "google.com",
           "gl": "us",
           "hl": "en",
           "num": num_results
       }
       
       search = GoogleSearch(params)
       results = search.get_dict()
       
       web_context = []
       if "organic_results" in results:
           logger.debug(f"Found {len(results['organic_results'])} search results")
           for result in results["organic_results"][:num_results]:
               title = result.get("title", "")
               snippet = result.get("snippet", "")
               web_context.append(f"Title: {title}\nContent: {snippet}")
       
       search_context = "\n\n".join(web_context)
       logger.info(f"Retrieved web search results with {len(search_context)} characters")
       return search_context
   except Exception as e:
       logger.error(f"Error with web search: {str(e)}")
       logger.error(traceback.format_exc())
       return ""

def process_input_node(node: NodeData) -> Dict[str, Any]:
   """Process input node"""
   logger.info(f"Processing input node: {node.id}")
   query = node.inputData.get('query', '') if node.inputData else ''
   logger.debug(f"Input query: {query[:100]}...")
   
   return {
       'query': query,
       'processed': True,
       'node_id': node.id,
       'type': 'input'
   }


def call_openai_llm(
    prompt: str,
    api_key: str,
    history: List[Dict] = [],
    file_context: str = '',
    model: str = "gpt-4.1-mini",
    temperature: float = 0.7
) -> str:
    """Call OpenAI LLM with chat history and file context"""
    try:
        logger.info(f"Calling OpenAI LLM with model: {model}")
        client = openai.OpenAI(api_key=api_key)
        
        model_mapping = {
            "GPT 4o- Mini": "gpt-4o-mini",
            "GPT-4": "gpt-4",
            "GPT-4.1": "gpt-4.1",
            "GPT-4.1 mini": "gpt-4.1-mini",
            "GPT-4.1 nano": "gpt-4.1-nano"
        }
        actual_model = model_mapping.get(model, "gpt-4.1-mini")
        
        logger.debug(f"Using actual model: {actual_model}")
        logger.debug(f"Prompt length: {len(prompt)} characters")
        logger.debug(f"History messages: {len(history)}")
        logger.debug(f"File context length: {len(file_context)}")
        
        role_map = {
            "ai": "assistant",   
            "human": "user",     
            "system": "system",
            "assistant": "assistant",
            "user": "user",
            "function": "function",
            "tool": "tool",
            "developer": "developer"
        }

        messages = []
        for msg in history:
            role = role_map.get(msg.get("type", "user"), "user")
            messages.append({
                "role": role,
                "content": msg.get("content", "")
            })

        messages.append({"role": "user", "content": prompt})
        
        if file_context:
            messages.append({
                "role": "system",
                "content": f"File context: {file_context}"
            })
        
        response = client.chat.completions.create(
            model=actual_model,
            messages=messages,
            temperature=temperature,
            max_tokens=1000
        )
        
        result = response.choices[0].message.content
        logger.info(f"LLM response generated: {len(result)} characters")
        return result
    except Exception as e:
        error_msg = f"Error calling LLM: {str(e)}"
        logger.error(error_msg)
        logger.error(traceback.format_exc())
        return error_msg


def process_llm_node(
    node: NodeData,
    query: str,
    context: str = '',
    history: List[Dict] = [],
    file_context: str = ''
) -> Dict[str, Any]:
    """Process LLM node with chat history and file context"""
    logger.info(f"Processing LLM node: {node.id}")
    
    try:
        api_key = node.inputData.get('apiKey', '') if node.inputData else ''
        model = node.inputData.get('model', 'GPT 4o- Mini') if node.inputData else 'GPT 4o- Mini'
        custom_prompt = node.inputData.get('prompt', '') if node.inputData else ''
        temperature = float(node.inputData.get('temperature', 0.75)) if node.inputData else 0.75
        web_search = node.inputData.get('webSearchTool', False) if node.inputData else False
        
        logger.debug(f"LLM parameters - Model: {model}, Temperature: {temperature}, Web search: {web_search}")
        
        if not api_key:
            logger.error("No API key provided for LLM processing")
            return {
                'response': 'No API key provided for LLM',
                'processed': False,
                'node_id': node.id,
                'type': 'llm'
            }
        
        prompt_parts = []
        
        if custom_prompt:
            prompt_parts.append(f"System Prompt: {custom_prompt}")
        
        web_results = ""
        if web_search:
            logger.info("Web search is enabled, performing search...")
            web_results = get_web_search_results(query)
            if web_results:
                prompt_parts.append(f"Web Search Results: {web_results}")
            else:
                logger.warning("Web search enabled but no results obtained")
        else:
            logger.info("Web search is disabled")
        
        prompt_parts.append(f"User Query: {query}")
        
        final_prompt = "\n\n".join(prompt_parts)
        logger.debug(f"Final prompt length: {len(final_prompt)} characters")
        
        response = call_openai_llm(
            final_prompt, api_key, history, file_context, model, temperature
        )
        
        logger.info(f"LLM processing completed for node {node.id}")
        return {
            'response': response,
            'model_used': model,
            'temperature': temperature,
            'web_search_used': web_search,
            'web_results_found': bool(web_results) if web_search else False,
            'processed': True,
            'node_id': node.id,
            'type': 'llm'
        }
        
    except Exception as e:
        error_msg = f'Error processing LLM: {str(e)}'
        logger.error(error_msg)
        logger.error(traceback.format_exc())
        return {
            'response': error_msg,
            'processed': False,
            'node_id': node.id,
            'type': 'llm'
        }



def process_output_node(node: NodeData, llm_response: str) -> Dict[str, Any]:
   """Process output node"""
   logger.info(f"Processing output node: {node.id}")
   
   return {
       'final_output': llm_response,
       'output_format': 'text',
       'processed': True,
       'node_id': node.id,
       'type': 'output'
   }




prepared_knowledge_bases = {}

def validate_workflow(nodes: List[NodeData], edges: List[EdgeData]) -> Dict[str, Any]:
    """Validate workflow structure and connectivity"""
    logger.info("Validating workflow structure...")
    
    errors = []
    warnings = []
    
    if not nodes:
        errors.append("No nodes found in workflow")
        return {"errors": errors, "warnings": warnings}
    
    node_types = [node.type for node in nodes]
    required_types = ['customInput', 'customOutput']
    
    for req_type in required_types:
        if req_type not in node_types:
            errors.append(f"Missing required node type: {req_type}")
    
    node_ids = [node.id for node in nodes]
    if len(node_ids) != len(set(node_ids)):
        errors.append("Duplicate node IDs found")
    
    if not edges:
        warnings.append("No edges found - nodes are not connected")
    else:
        node_id_set = set(node_ids)
        for edge in edges:
            if edge.source not in node_id_set:
                errors.append(f"Edge references non-existent source node: {edge.source}")
            if edge.target not in node_id_set:
                errors.append(f"Edge references non-existent target node: {edge.target}")
    
    input_nodes = [n for n in nodes if n.type == 'customInput']
    output_nodes = [n for n in nodes if n.type == 'customOutput']
    
    if len(input_nodes) > 1:
        warnings.append("Multiple input nodes found - only first will be processed")
    if len(output_nodes) > 1:
        warnings.append("Multiple output nodes found - only first will be processed")
    
    if input_nodes and edges:
        input_connected = any(edge.source == input_nodes[0].id for edge in edges)
        if not input_connected:
            warnings.append("Input node is not connected to any other nodes")
    
    if output_nodes and edges:
        output_connected = any(edge.target == output_nodes[0].id for edge in edges)
        if not output_connected:
            warnings.append("Output node does not receive input from any nodes")
    
    return {"errors": errors, "warnings": warnings}

def validate_node_configuration(node: NodeData) -> List[str]:
    """Validate individual node configuration"""
    node_errors = []
    node_data = node.inputData if node.inputData else node.data
    
    if node.type == 'customInput':
        query = node_data.get('query', '') if node_data else ''
        if not query or not query.strip():
            node_errors.append(f"Input node {node.id}: No query provided")
    
    elif node.type == 'knowledge':
        api_key = node_data.get('apiKey', '') if node_data else ''
        file_info = node_data.get('uploadedFile', {}) if node_data else {}
        
        if not api_key:
            node_errors.append(f"Knowledge node {node.id}: No API key provided")
        if not file_info or not file_info.get('name'):
            node_errors.append(f"Knowledge node {node.id}: No file uploaded")
    
    elif node.type == 'llm':
        api_key = node_data.get('apiKey', '') if node_data else ''
        if not api_key:
            node_errors.append(f"LLM node {node.id}: No API key provided")
    
    return node_errors
   
   

def retrieve_context_prepared(query: str, api_key: str, prep_id: str, top_k: int = 3) -> str:
    """Retrieve context using prepared knowledge base"""
    global index
    if not index:
        logger.warning("Pinecone index not available for retrieval")
        return ""
    
    try:
        if prep_id not in prepared_knowledge_bases:
            logger.warning(f"Prepared knowledge base not found: {prep_id}")
            return ""
        
        prep_data = prepared_knowledge_bases[prep_id]
        if not prep_data.get('ready', False):
            logger.warning(f"Knowledge base not ready: {prep_id}")
            return ""
        
        logger.info(f"Retrieving context using prepared KB: {prep_id}")
        
        query_embeddings = get_openai_embeddings(query, api_key)
        if not query_embeddings:
            logger.warning("Could not generate query embeddings")
            return prep_data['text_content'][:2000]  
        
        search_results = index.query(
            vector=query_embeddings,
            top_k=top_k,
            include_metadata=True,
            filter={"doc_id": prep_data['doc_id']}
        )
        
        context_chunks = []
        for match in search_results.matches:
            if match.score > 0.7:  
                context_chunks.append(match.metadata.get("text", ""))
        
        if context_chunks:
            context = "\n".join(context_chunks)
            logger.info(f"Retrieved prepared context: {len(context)} characters")
            return context
        else:
            fallback_text = prep_data['text_content'][:2000]
            logger.info("Using fallback text from prepared knowledge base")
            return fallback_text
            
    except Exception as e:
        logger.error(f"Error retrieving prepared context: {str(e)}")
        return ""




# ===================================================================================
# --- ROUTES ---
# ===================================================================================

@app.get("/")
async def root():
   logger.info("Root endpoint accessed")
   return {"message": "Workflow Processing API is running..."}

@app.get("/health")
async def health_check():
   logger.debug("Health check endpoint accessed")
   return {"status": "healthy", "timestamp": datetime.now().isoformat()}


@app.get("/workflows", response_model=List[WorkflowResponse])
async def get_workflows(database: Session = Depends(get_db)):
    try:
        workflows = database.query(Workflow).all()
        return workflows
    except OperationalError:
        database.rollback()
        raise HTTPException(status_code=500, detail="Database connection error")

@app.post("/workflows", response_model=WorkflowResponse)
async def create_workflow(workflow: WorkflowCreate, database: Session = Depends(get_db)):
    try:
        db_workflow = Workflow(name=workflow.name, description=workflow.description)
        database.add(db_workflow)
        database.commit()
        database.refresh(db_workflow)
        return db_workflow
    except OperationalError:
        database.rollback()
        raise HTTPException(status_code=500, detail="Database connection error")
    except Exception as e:
        database.rollback()
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/upload-file/{workflow_id}")
async def upload_file(workflow_id: str, file: UploadFile = File(...)):
    """Upload file for knowledge base processing and associate with workflow"""
    try:
        logger.info(f"Uploading file: {file.filename} for workflow: {workflow_id}")
        
        if not file.filename.lower().endswith(('.pdf', '.txt')):
            logger.error(f"Unsupported file type: {file.filename}")
            raise HTTPException(status_code=400, detail="Only PDF and TXT files are supported")
        
        file_content = await file.read()
        file_id = str(uuid.uuid4())
        
        if file.filename.lower().endswith('.pdf'):
            text_content = extract_text_from_pdf(file_content)
        else:
            text_content = extract_text_from_txt(file_content)
        
        db = SessionLocal()
        try:
            workflow = db.query(Workflow).filter(Workflow.id == workflow_id).first()
            if not workflow:
                raise HTTPException(status_code=404, detail="Workflow not found")
            
            db_file = UploadedFile(
                id=file_id,
                filename=file.filename,
                text_content=text_content,
                content_type=file.content_type
            )
            db.add(db_file)
            
            workflow.uploaded_file = file_id
            
            db.commit()
            logger.info(f"File stored in database: {file.filename} with {len(text_content)} characters and associated with workflow: {workflow_id}")
        except Exception as db_error:
            db.rollback()
            logger.error(f"Database error: {str(db_error)}")
            raise HTTPException(status_code=500, detail=f"Database error: {str(db_error)}")
        finally:
            db.close()
        
        return {"file_id": file_id, "filename": file.filename, "text_length": len(text_content), "workflow_id": workflow_id}
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error uploading file: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Error uploading file: {str(e)}")



@app.post("/buildstack/{workflow_id}", response_model=ValidationResult)
async def build_stack(workflow_id: str, request: BuildStackRequest):
    """Validate workflow and prepare knowledge bases"""
    logger.info("Starting build stack validation...")
    
    db = SessionLocal()
    try:
        workflow = db.query(Workflow).filter(Workflow.id == workflow_id).first()
        if not workflow:
            raise HTTPException(status_code=404, detail="Workflow not found")

        nodes = request.nodes
        edges = request.edges

        validation_result = validate_workflow(nodes, edges)
        errors = validation_result["errors"]
        warnings = validation_result["warnings"]

        for node in nodes:
            node_errors = validate_node_configuration(node)
            errors.extend(node_errors)

        if errors:
            return ValidationResult(
                success=False,
                message=f"Workflow validation failed with {len(errors)} errors",
                errors=errors,
                warnings=warnings
            )

        knowledge_prep_id = None
        prep_status = "none"

        knowledge_nodes = [n for n in nodes if n.type == 'knowledge']
        if knowledge_nodes:
            prep_results = []
            for kb_node in knowledge_nodes:
                prep_result = await prepare_knowledge_base(kb_node)
                prep_results.append(prep_result)

                if prep_result["success"]:
                    knowledge_prep_id = prep_result["preparation_id"]
                    prep_status = "ready"
                else:
                    errors.append(f"Knowledge base preparation failed: {prep_result.get('error', 'Unknown error')}")

            if errors:
                prep_status = "failed"

        success = len(errors) == 0
        message = "Workflow validation successful" if success else "Workflow validation failed"

        if knowledge_prep_id:
            message += f" - Knowledge base prepared: {knowledge_prep_id}"

        if knowledge_prep_id:
            workflow.knowledge_preparation_id = knowledge_prep_id
        if request.file_id:  
            workflow.uploaded_file = request.file_id
        db.commit()

        return ValidationResult(
            success=success,
            message=message,
            errors=errors,
            warnings=warnings,
            knowledge_preparation_id=knowledge_prep_id,
            preparation_status=prep_status
        )
    except Exception as e:
        db.rollback()
        error_msg = f"Error during build stack validation: {str(e)}"
        logger.error(error_msg)
        logger.error(traceback.format_exc())
        return ValidationResult(
            success=False,
            message=error_msg,
            errors=[error_msg],
            warnings=[]
        )
    finally:
        db.close()



@app.post("/pipelines/parse", response_model=ProcessingResult)
async def parse_pipeline(workflow: WorkflowData, preparation_id: Optional[str] = None):
    start_time = datetime.now()
    logger.info("Starting pipeline processing...")
    history = workflow.history if workflow.history is not None else []
    logger.debug(f"Workflow data: {len(workflow.nodes)} nodes, {len(workflow.edges)} edges, {len(history)} history messages")

    if preparation_id:
        logger.info(f"Using preparation ID: {preparation_id}")

    try:
        nodes = [NodeData(**node) for node in workflow.nodes]
        edges = [EdgeData(**edge) for edge in workflow.edges]

        node_lookup = {node.id: node for node in nodes}
        logger.debug(f"Node types: {[node.type for node in nodes]}")

        processing_results = {}
        query = ""
        context = ""
        llm_response = ""

        for node in nodes:
            if node.type == 'customInput':
                result = process_input_node(node)
                query = result['query']
                processing_results[node.id] = result

        for node in nodes:
            if node.type == 'knowledge':
                result = process_knowledge_node(node, query, preparation_id)
                context = result['context']
                processing_results[node.id] = result

        for node in nodes:
            if node.type == 'llm':
                result = process_llm_node(node, query, context='', history=history, file_context=context)
                llm_response = result['response']
                processing_results[node.id] = {
                    **result,
                    'file_context': context[:1000] if context else ''
                }

        for node in nodes:
            if node.type == 'customOutput':
                result = process_output_node(node, llm_response)
                processing_results[node.id] = result

        end_time = datetime.now()
        processing_time = (end_time - start_time).total_seconds()

        return ProcessingResult(
            success=True,
            message="Pipeline processed successfully",
            num_nodes=len(nodes),
            num_edges=len(edges),
            outputs=processing_results,
            processing_time=processing_time,
            preparation_used=preparation_id if preparation_id else None
        )

    except Exception as e:
        error_msg = f"Error processing pipeline: {str(e)}"
        logger.error(error_msg)
        logger.error(traceback.format_exc())
        raise HTTPException(status_code=500, detail=error_msg)



if __name__ == "__main__":
    import uvicorn
    logger.info("Starting Workflow Processing API server...")
    uvicorn.run(app, host="127.0.0.1", port=8000, log_level="debug")