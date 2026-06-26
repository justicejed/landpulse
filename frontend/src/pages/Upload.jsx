// src/pages/Upload.jsx
// Upload screen — before/after imagery, triggers analysis

import { useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDropzone } from 'react-dropzone'
import axios from 'axios'

const T = {
  bg: '#080D14', panel: '#0D1520', surface: '#111C2B', elevated: '#162033',
  border: '#1A2840', borderHi: '#243652', accent: '#2DD4BF', accentGlow: '#2DD4BF18',
  accentMid: '#2DD4BF35', text: '#CDD8EE', textSub: '#7A90B5', textDim: '#374D6E',
}

function DropZone({ label, date, file, onFile }) {
  const onDrop = useCallback(accepted => { if (accepted[0]) onFile(accepted[0]) }, [onFile])
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop, accept: { 'image/tiff': ['.tif', '.tiff'], 'image/jp2': ['.jp2'], 'image/png': ['.png'] }, maxFiles: 1
  })
  return (
    <div {...getRootProps()} style={{
      border: `1.5px dashed ${file ? T.accent : isDragActive ? T.accent : T.borderHi}`,
      borderRadius: 10, padding: '20px 16px', textAlign: 'center', cursor: 'pointer', flex: 1,
      background: file ? T.accentGlow : isDragActive ? T.accentGlow : T.elevated, transition: 'all 0.2s'
    }}>
      <input {...getInputProps()} />
      {file ? (
        <>
          <div style={{ fontSize: 24, marginBottom: 8 }}>✓</div>
          <div style={{ fontSize: 13, fontWeight: 700, color: T.accent }}>{label}</div>
          <div style={{ fontSize: 11, color: T.textSub, marginTop: 3 }}>{file.name} · {(file.size / 1e6).toFixed(1)} MB</div>
          <div style={{ fontSize: 10, color: T.textDim, marginTop: 2 }}>Click to replace</div>
        </>
      ) : (
        <>
          <div style={{ fontSize: 28, marginBottom: 8, opacity: 0.35 }}>⬆</div>
          <div style={{ fontSize: 13, fontWeight: 600, color: T.text }}>{label}</div>
          <div style={{ fontSize: 11, color: T.textSub, marginTop: 6, lineHeight: 1.6 }}>
            Drag & drop or click<br />GeoTIFF · JP2 · TIF · PNG
          </div>
          <div style={{ fontSize: 10, color: T.textDim, marginTop: 6 }}>Max 2 GB · Satellite or drone</div>
        </>
      )}
    </div>
  )
}

export default function Upload() {
  const navigate = useNavigate()
  const [beforeFile, setBefore] = useState(null)
  const [afterFile, setAfter]   = useState(null)
  const [loading, setLoading]   = useState(false)
  const [error, setError]       = useState(null)

  async function handleRun() {
    if (!beforeFile || !afterFile) return
    setLoading(true); setError(null)
    try {
      const form = new FormData()
      form.append('before', beforeFile)
      form.append('after', afterFile)
      const { data } = await axios.post('/api/analyses', form)
      navigate(`/workspace/${data.analysis_id}`)
    } catch (e) {
      setError(e?.response?.data?.detail || 'Upload failed. Try again.')
      setLoading(false)
    }
  }

  const ready = beforeFile && afterFile

  return (
    <div style={{ minHeight: '100vh', background: T.bg, color: T.text, fontFamily: 'inherit', display: 'flex', flexDirection: 'column' }}>
      {/* Topbar */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '14px 24px', borderBottom: `1px solid ${T.border}`, background: T.panel }}>
        <svg width="20" height="20" viewBox="0 0 22 22"><polygon points="11,2 20,7 20,15 11,20 2,15 2,7" fill="none" stroke={T.accent} strokeWidth="1.5"/><circle cx="11" cy="11" r="2" fill={T.accent}/></svg>
        <span style={{ fontWeight: 800, fontSize: 15, letterSpacing: '-0.03em' }}>LandPulse</span>
        <span style={{ marginLeft: 8, fontSize: 10, color: T.textDim, padding: '2px 8px', border: `1px solid ${T.border}`, borderRadius: 20 }}>beta</span>
      </div>

      {/* Body */}
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <div style={{ maxWidth: 660, width: '100%' }}>
          <div style={{ textAlign: 'center', marginBottom: 32 }}>
            <div style={{ fontSize: 11, color: T.accent, letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: 12, fontWeight: 600 }}>Land Change Detection</div>
            <h1 style={{ fontSize: 30, fontWeight: 800, letterSpacing: '-0.04em', margin: '0 0 12px', lineHeight: 1.15 }}>
              Upload two images.<br /><span style={{ color: T.accent }}>See exactly what changed.</span>
            </h1>
            <p style={{ fontSize: 14, color: T.textSub, margin: 0, lineHeight: 1.7 }}>
              Satellite or drone imagery. AI co-registers, detects change, and outputs<br />
              an annotated map, GIS files, and a plain-language report.
            </p>
          </div>

          <div style={{ background: T.panel, border: `1px solid ${T.border}`, borderRadius: 14, padding: 24 }}>
            <div style={{ display: 'flex', gap: 12, marginBottom: 20 }}>
              <DropZone label="Before image" file={beforeFile} onFile={setBefore} />
              <div style={{ display: 'flex', alignItems: 'center', color: T.textDim, padding: '0 4px' }}>→</div>
              <DropZone label="After image"  file={afterFile}  onFile={setAfter} />
            </div>

            {error && (
              <div style={{ background: '#EF444415', border: '1px solid #EF4444', borderRadius: 8, padding: '10px 14px', fontSize: 12, color: '#EF4444', marginBottom: 14 }}>
                {error}
              </div>
            )}

            <button onClick={handleRun} disabled={!ready || loading} style={{
              width: '100%', padding: 13, borderRadius: 9, fontSize: 13, fontWeight: 700,
              border: 'none', cursor: ready && !loading ? 'pointer' : 'not-allowed',
              background: ready && !loading ? `linear-gradient(90deg, ${T.accent}, #22D3EE)` : T.surface,
              color: ready && !loading ? '#080D14' : T.textDim, transition: 'all 0.2s',
              boxShadow: ready && !loading ? `0 0 24px ${T.accent}40` : 'none'
            }}>
              {loading ? 'Uploading...' : !beforeFile ? 'Upload before image to continue' : !afterFile ? 'Upload after image to continue' : 'Run Change Detection →'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
