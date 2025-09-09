from pydantic import BaseModel
from typing import List, Dict, Any, Optional
from sqlalchemy import Column, String, Text, DateTime
from sqlalchemy.dialects.postgresql import UUID as PGUUID
from sqlalchemy.orm import declarative_base
from uuid import UUID
import uuid
from datetime import datetime

Base = declarative_base()

# --- DATABASE MODELS ---
class Workflow(Base):
    __tablename__ = "workflows"

    id = Column(PGUUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String, nullable=False)
    description = Column(Text, nullable=False)
    knowledge_preparation_id = Column(String, nullable=True)
    uploaded_file = Column(String, nullable=True)


class UploadedFile(Base):
    __tablename__ = "uploaded_files"
    
    id = Column(PGUUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    filename = Column(String, nullable=False)
    text_content = Column(Text, nullable=False)
    content_type = Column(String, nullable=True)
    upload_date = Column(DateTime, default=datetime.now)


# --- SCHEMAS ---
class WorkflowResponse(BaseModel):
    id: UUID
    name: str
    description: str
    knowledge_preparation_id: Optional[str] = None
    uploaded_file: Optional[str] = None

    class Config:
        from_attributes = True


class WorkflowCreate(BaseModel):
    name: str
    description: str


class NodeData(BaseModel):
    id: str
    type: str
    position: Optional[dict] = None
    data: Optional[dict] = None
    inputData: Optional[dict] = None


class EdgeData(BaseModel):
    id: str
    source: str
    target: str
    sourceHandle: Optional[str] = None
    targetHandle: Optional[str] = None


class BuildStackRequest(BaseModel):
    nodes: List[NodeData]
    edges: List[EdgeData]
    file_id: Optional[str] = None 

class ValidationResult(BaseModel):
    success: bool
    message: str
    errors: List[str]
    warnings: List[str]
    knowledge_preparation_id: Optional[str] = None
    preparation_status: Optional[str] = None


class ProcessingResult(BaseModel):
    success: bool
    message: str
    num_nodes: int
    num_edges: int
    outputs: Dict[str, Any]
    processing_time: float
    preparation_used: Optional[str] = None


class WorkflowData(BaseModel):
    nodes: List[dict]
    edges: List[dict]
    timestamp: str
    history: Optional[List[dict]] = None
