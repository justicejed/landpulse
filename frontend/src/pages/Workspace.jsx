// src/pages/Workspace.jsx
// Main analysis workspace — map, stats, report, files

import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import axios from 'axios'
import Map, { Source, Layer } from 'react-map-gl'
import 'mapbox-gl/dist/mapbox-gl.css'

const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN

const T = {
  bg: '#080D14', panel: '#0D1520', surface: '#111C2B', elevated: '#162033',
  border: '#1A2840', borderHi: '#243652', accent: '#2DD4BF', accentGlow: '#2DD4BF18',
  accentMid: '#2DD4BF35', danger: '#EF4444', warn: '#F59E0B', water: '#3B82F6',
  text: '#CDD8EE', textSub: '#7A90B5', textDim: '#374D6E',
}

const CATS = [
  { id: 'veg',   label: 'Vegetation loss',  color: '#EF4444' },
  { id: 'urban', label: 'New construction',  color: '#F59E0B' },
  { id: 'water', label: 'Water expansion',   color: '#3B82F6' },
  { id: 'bare',  label: 'Bare soil',         color: '#A16207' },
  { id: 'nc',    label: 'No change',         color: '#2DD4BF' },
]

function NavItem({ icon, label, active, onClick }) {
  return (
    <div onClick={onClick} style={{
      display: 'flex', alignItems: 'center', gap: 9, padding: '8px 10px',
      borderRadius: 7, cursor: 'pointer', marginBottom: 2,
      background: active ? T.accentGlow : 'transparent',
      border: `1px solid ${active ? T.accentMid : 'transparent'}`, transition: 'all 0.15s'
    }}>
      <span style={{ fontSize: 14, opacity: active ? 1 : 0.5 }}>{icon}</span>
      <span style={{ fontSize: 12, fontWeight: active ? 600 : 400, color: active ? T.accent : T.textSub }}>{label}</span>
    </div>
  )
}

export default function Workspace() {
  const { analysisId } = useParams()
  const navigate = useNavigate()
  const [analysis, setAnalysis] = useState(null)
  const [status, setStatus]     = useState('processing') // processing | done | error
  const [nav, setNav]           = useState('map')
  const [activeCat, setActiveCat] = useState(null)
  const [viewState, setViewState] = useState({ longitude: 23.59, latitude: 46.87, zoom: 11 })

  // Poll backend until analysis is done
  useEffect(() => {
    let interval
    async function poll() {
      try {
        const { data } = await axios.get(`/api/analyses/${analysisId}`)
        if (data.status === 'done') {
          setAnalysis(data); setStatus('done')
          clearInterval(interval)
        } else if (data.status === 'error') {
          setStatus('error'); clearInterval(interval)
        }
      } catch { setStatus('error'); clearInterval(interval) }
    }
    poll()
    interval = setInterval(poll, 3000)
    return () => clearInterval(interval)
  }, [analysisId])

  if (status === 'processing') return (
    <div style={{ minHeight: '100vh', background: T.bg, color: T.text, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 16 }}>
      <div style={{ fontSize: 13, color: T.textSub }}>Running change detection...</div>
      <div style={{ width: 240, height: 4, background: T.surface, borderRadius: 4, overflow: 'hidden' }}>
        <div style={{ height: '100%', width: '60%', background: T.accent, borderRadius: 4, animation: 'pulse 1.5s infinite' }} />
      </div>
      <div style={{ fontSize: 11, color: T.textDim }}>This takes 30–90 seconds</div>
      <style>{`@keyframes pulse{0%,100%{opacity:1}50%{opacity:0.4}}`}</style>
    </div>
  )

  if (status === 'error') return (
    <div style={{ minHeight: '100vh', background: T.bg, color: T.text, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 12 }}>
      <div style={{ fontSize: 13, color: '#EF4444' }}>Analysis failed.</div>
      <button onClick={() => navigate('/')} style={{ fontSize: 12, color: T.accent, background: 'transparent', border: `1px solid ${T.accentMid}`, borderRadius: 7, padding: '7px 16px', cursor: 'pointer' }}>← Start over</button>
    </div>
  )

  const stats = analysis?.stats || {}
  const geojson = analysis?.change_geojson || null

  return (
    <div style={{ height: '100vh', background: T.bg, color: T.text, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>

      {/* Topbar */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '0 16px', height: 46, borderBottom: `1px solid ${T.border}`, background: T.panel, flexShrink: 0 }}>
        <svg width="18" height="18" viewBox="0 0 22 22"><polygon points="11,2 20,7 20,15 11,20 2,15 2,7" fill="none" stroke={T.accent} strokeWidth="1.5"/><circle cx="11" cy="11" r="2" fill={T.accent}/></svg>
        <span style={{ fontWeight: 800, fontSize: 14, letterSpacing: '-0.03em' }}>LandPulse</span>
        <div style={{ width: 1, height: 18, background: T.border }} />
        <span style={{ fontSize: 11, color: T.textSub, cursor: 'pointer' }} onClick={() => navigate('/')}>Analyses</span>
        <span style={{ fontSize: 11, color: T.textDim }}>/</span>
        <span style={{ fontSize: 11, color: T.text, fontWeight: 600 }}>{analysis?.name || analysisId}</span>
        <div style={{ flex: 1 }} />
        <a href={`/api/analyses/${analysisId}/export/zip`} style={{
          padding: '5px 14px', borderRadius: 7, fontSize: 11, fontWeight: 700,
          background: `linear-gradient(90deg, ${T.accent}, #22D3EE)`, color: T.bg,
          textDecoration: 'none', letterSpacing: '-0.01em'
        }}>↓ Export all</a>
      </div>

      {/* Body */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>

        {/* Left nav */}
        <div style={{ width: 196, background: T.panel, borderRight: `1px solid ${T.border}`, display: 'flex', flexDirection: 'column', flexShrink: 0 }}>
          <div style={{ padding: '12px 10px 6px', fontSize: 9, color: T.textDim, letterSpacing: '0.1em', textTransform: 'uppercase' }}>Workspace</div>
          <div style={{ padding: '0 6px' }}>
            {[['🗺','Map view','map'],['📊','Statistics','stats'],['📄','Report','report'],['📁','Output files','files']].map(([icon,label,id]) => (
              <NavItem key={id} icon={icon} label={label} active={nav===id} onClick={() => setNav(id)} />
            ))}
          </div>
          <div style={{ marginTop: 'auto', padding: '10px 10px 14px' }}>
            <div style={{ background: T.elevated, border: `1px solid ${T.border}`, borderRadius: 8, padding: '10px 12px' }}>
              <div style={{ fontSize: 10, color: T.textSub, marginBottom: 6 }}>Analysis info</div>
              {[['Total area', stats.total_ha ? `${stats.total_ha} ha` : '—'],['Changed', stats.changed_pct ? `${stats.changed_pct}%` : '—'],['Source', analysis?.source || '—']].map(([k,v]) => (
                <div key={k} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
                  <span style={{ fontSize: 10, color: T.textDim }}>{k}</span>
                  <span style={{ fontSize: 10, color: T.textSub, fontWeight: 600 }}>{v}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Map */}
        {nav === 'map' && (
          <div style={{ flex: 1, position: 'relative' }}>
            <Map
              {...viewState}
              onMove={e => setViewState(e.viewState)}
              mapStyle="mapbox://styles/mapbox/dark-v11"
              mapboxAccessToken={MAPBOX_TOKEN}
              style={{ width: '100%', height: '100%' }}
            >
              {geojson && (
                <Source id="changes" type="geojson" data={geojson}>
                  <Layer id="change-fill" type="fill" paint={{ 'fill-color': ['get', 'color'], 'fill-opacity': 0.55 }} />
                  <Layer id="change-outline" type="line" paint={{ 'line-color': '#fff', 'line-width': 0.5, 'line-opacity': 0.3 }} />
                </Source>
              )}
            </Map>
            {/* Legend */}
            <div style={{ position: 'absolute', bottom: 24, left: 16, background: 'rgba(8,13,20,0.9)', border: `1px solid ${T.border}`, borderRadius: 9, padding: '10px 14px', backdropFilter: 'blur(8px)' }}>
              {CATS.filter(c => c.id !== 'nc').map(c => (
                <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                  <div style={{ width: 10, height: 10, borderRadius: 2, background: c.color, flexShrink: 0 }} />
                  <span style={{ fontSize: 11, color: T.textSub }}>{c.label}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Stats */}
        {nav === 'stats' && (
          <div style={{ flex: 1, padding: 24, overflow: 'auto' }}>
            <div style={{ fontSize: 10, color: T.textDim, letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 16 }}>Change Statistics</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 24 }}>
              {[['Total area', stats.total_ha, 'ha'],['Changed area', stats.changed_ha, 'ha'],['% Changed', stats.changed_pct, '%']].map(([l,v,u]) => (
                <div key={l} style={{ background: T.elevated, border: `1px solid ${T.border}`, borderRadius: 10, padding: '14px 16px' }}>
                  <div style={{ fontSize: 11, color: T.textSub, marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.07em' }}>{l}</div>
                  <div style={{ fontSize: 26, fontWeight: 800, color: T.accent, letterSpacing: '-0.04em' }}>{v ?? '—'}<span style={{ fontSize: 14, color: T.textSub }}> {u}</span></div>
                </div>
              ))}
            </div>
            {(stats.categories || []).map((c, i) => (
              <div key={c.label} style={{ background: T.elevated, border: `1px solid ${T.border}`, borderRadius: 10, padding: '12px 14px', marginBottom: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 7 }}>
                  <span style={{ fontSize: 13, fontWeight: 600 }}>{c.label}</span>
                  <div style={{ display: 'flex', gap: 12 }}>
                    <span style={{ fontSize: 12, color: T.textDim }}>{c.ha} ha</span>
                    <span style={{ fontSize: 12, fontWeight: 700, color: CATS.find(x => x.id === c.id)?.color || T.accent }}>{c.pct}%</span>
                  </div>
                </div>
                <div style={{ background: T.bg, borderRadius: 3, height: 5, overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${c.pct}%`, background: CATS.find(x => x.id === c.id)?.color || T.accent, borderRadius: 3, transition: 'width 0.8s' }} />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Report */}
        {nav === 'report' && (
          <div style={{ flex: 1, padding: 24, overflow: 'auto', maxWidth: 720 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <div style={{ fontSize: 10, color: T.textDim, letterSpacing: '0.1em', textTransform: 'uppercase' }}>Auto-generated Report</div>
              <a href={`/api/analyses/${analysisId}/export/pdf`} style={{ fontSize: 11, color: T.accent, background: T.accentGlow, border: `1px solid ${T.accentMid}`, borderRadius: 6, padding: '5px 12px', textDecoration: 'none', fontWeight: 700 }}>↓ PDF</a>
            </div>
            {(analysis?.report?.sections || []).map(s => (
              <div key={s.title} style={{ marginBottom: 20 }}>
                <div style={{ fontSize: 10, color: T.accent, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>{s.title}</div>
                <div style={{ fontSize: 13, color: T.textSub, lineHeight: 1.7 }}>{s.body}</div>
              </div>
            ))}
          </div>
        )}

        {/* Files */}
        {nav === 'files' && (
          <div style={{ flex: 1, padding: 24, overflow: 'auto', maxWidth: 600 }}>
            <div style={{ fontSize: 10, color: T.textDim, letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 16 }}>Output Files</div>
            {(analysis?.outputs || []).map(f => (
              <div key={f.filename} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderBottom: `1px solid ${T.border}20` }}>
                <div style={{ width: 32, height: 32, borderRadius: 7, background: T.elevated, border: `1px solid ${T.border}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 9, color: T.accent, fontWeight: 800 }}>{f.type}</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 12, fontWeight: 600 }}>{f.filename}</div>
                  <div style={{ fontSize: 11, color: T.textDim }}>{f.description} · {f.size}</div>
                </div>
                <a href={`/api/analyses/${analysisId}/export/${f.type.toLowerCase()}`} style={{ fontSize: 13, color: T.textSub, textDecoration: 'none', padding: 4 }}>↓</a>
              </div>
            ))}
          </div>
        )}

        {/* Right sidebar — always visible on map */}
        {nav === 'map' && (
          <div style={{ width: 248, background: T.panel, borderLeft: `1px solid ${T.border}`, padding: 14, overflow: 'auto', flexShrink: 0 }}>
            <div style={{ fontSize: 10, color: T.textDim, letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 10 }}>Change summary</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 14 }}>
              {[['%',stats.changed_pct,'Changed',T.accent],['ha',stats.changed_ha,'Affected','#F59E0B']].map(([u,v,l,c]) => (
                <div key={l} style={{ background: T.elevated, border: `1px solid ${T.border}`, borderRadius: 8, padding: '10px 12px' }}>
                  <div style={{ fontSize: 20, fontWeight: 800, color: c }}>{v ?? '—'}</div>
                  <div style={{ fontSize: 11, color: T.textSub }}>{u}</div>
                  <div style={{ fontSize: 10, color: T.textDim }}>{l}</div>
                </div>
              ))}
            </div>
            <div style={{ fontSize: 10, color: T.textDim, letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 8 }}>By category</div>
            {(stats.categories || []).map(c => (
              <div key={c.id} onClick={() => setActiveCat(activeCat === c.id ? null : c.id)}
                style={{ background: activeCat === c.id ? T.elevated : 'transparent', border: `1px solid ${activeCat === c.id ? T.borderHi : 'transparent'}`, borderRadius: 8, padding: '7px 10px', marginBottom: 4, cursor: 'pointer', transition: 'all 0.15s' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <div style={{ width: 8, height: 8, borderRadius: 2, background: CATS.find(x => x.id === c.id)?.color || T.accent }} />
                    <span style={{ fontSize: 11, fontWeight: 500 }}>{c.label}</span>
                  </div>
                  <span style={{ fontSize: 11, fontWeight: 700, color: CATS.find(x => x.id === c.id)?.color || T.accent }}>{c.pct}%</span>
                </div>
                <div style={{ background: T.bg, borderRadius: 3, height: 4, overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${c.pct}%`, background: CATS.find(x => x.id === c.id)?.color || T.accent, borderRadius: 3 }} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
