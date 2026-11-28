
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(
    title="ASHA Saathi API",
    description="Voice-first documentation and follow-up assistant for ASHA workers",
    version="0.1.0"
)

# Allow communication with the React frontend during development
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173"
    ],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"]
)


@app.get("/")
def root():
    return {
        "application": "ASHA Saathi",
        "message": "Your Voice. Your Records. Every Follow-up Remembered.",
        "version": "0.1.0"
    }


@app.get("/api/health")
def health_check():
    return {
        "status": "healthy",
        "service": "ASHA Saathi Backend",
        "version": "0.1.0"
    }
