# CAPER Research & Analytics Dashboard

## Windows PowerShell Setup

1. Ensure the FastAPI backend is running:
   ```powershell
   e:\CAPER\.venv\Scripts\python.exe -m uvicorn api.main:app --host 127.0.0.1 --port 8000
   ```
2. Install frontend dependencies and start Vite dev server:
   ```powershell
   cd e:\CAPER\dashboard\caper-dashboard
   npm install
   npm run dev
   ```
3. Open `http://localhost:5173` in your browser.
