# LandPulse

AI-powered land change detection — satellite & drone imagery, no GIS skills required.

## Stack
- **Frontend**: React + Vite + Mapbox GL JS
- **Backend**: FastAPI (Python)
- **AI Pipeline**: GDAL + rasterio + U-Net change detection
- **Data**: Sentinel Hub API + user-uploaded GeoTIFF
- **Auth & DB**: Supabase
- **Deploy**: Cloudflare Pages (frontend) + Cloudflare Workers / Railway (backend)
- **Version control**: GitHub

## Project structure
```
landpulse/
├── frontend/         # React app
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   └── main.jsx
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
├── backend/          # FastAPI app
│   ├── app/
│   │   ├── main.py
│   │   ├── routers/
│   │   ├── services/
│   │   └── models/
│   ├── requirements.txt
│   └── .env.example
└── README.md
```

## Setup

### Frontend
```bash
cd frontend
npm install
npm run dev
```

### Backend
```bash
cd backend
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

## Environment variables
Copy `backend/.env.example` to `backend/.env` and fill in your keys.
