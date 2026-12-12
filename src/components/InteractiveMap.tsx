import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Map as MapLibreMap,
  Marker,
  setWorkerUrl,
  type GeoJSONSource,
  type MapMouseEvent,
  type StyleSpecification,
} from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'

setWorkerUrl('/maplibre-gl-worker.mjs')
import { Crosshair, Layers, Pencil, RotateCcw, Search, ZoomIn, ZoomOut } from 'lucide-react'
import type { AppLocale, PropertyRecord, Wave1Region } from '../core/types.js'
import type { CatalogPin } from '../lib/api.js'
import { convertCurrency, formatMoney, UI_COPY } from '../lib/format.js'

export interface InteractiveMapProps {
  region: Wave1Region
  pins: CatalogPin[]
  properties: PropertyRecord[]
  selectedId: string | null
  hoveredId: string | null
  currency: string
  locale: AppLocale
  activePolygon: Array<[number, number]> | null
  activeBbox?: string | null
  onSelectProperty: (propertyId: string) => void
  onHoverProperty: (propertyId: string | null) => void
  onApplyPolygon: (polygon: Array<[number, number]> | null) => void
  onApplyBbox?: (bbox: string | null) => void
}

type BasemapId = 'positron' | 'liberty' | 'carto'

const REGION_VIEWPORTS: Record<
  Wave1Region,
  { center: [number, number]; zoom: number; label: string }
> = {
  UAE: { center: [55.235, 25.145], zoom: 10.4, label: 'Dubai · Marina → Creek Harbour' },
  CY: { center: [33.075, 34.695], zoom: 11.4, label: 'Limassol · Marina → Agios Tychonas' },
  ES: { center: [-0.24, 38.54], zoom: 9.2, label: 'Alicante & Costa Blanca' },
  AM: { center: [44.514, 40.184], zoom: 13.0, label: 'Yerevan · Kentron & Cascade' },
  TR: { center: [29.025, 41.04], zoom: 11.2, label: 'Istanbul · Bosphorus & Kadıköy' },
  GE: { center: [44.782, 41.706], zoom: 12.5, label: 'Tbilisi · Vake, Vera & Sololaki' },
}

const CARTO_VOYAGER_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    'carto-voyager': {
      type: 'raster',
      tiles: [
        'https://a.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}@2x.png',
        'https://b.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}@2x.png',
        'https://c.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}@2x.png',
        'https://d.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}@2x.png',
      ],
      tileSize: 256,
      attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
    },
  },
  layers: [
    {
      id: 'carto-voyager-layer',
      type: 'raster',
      source: 'carto-voyager',
      minzoom: 0,
      maxzoom: 20,
    },
  ],
}

function resolveMapStyle(basemap: BasemapId): string | StyleSpecification {
  if (basemap === 'positron') return 'https://tiles.openfreemap.org/styles/positron'
  if (basemap === 'liberty') return 'https://tiles.openfreemap.org/styles/liberty'
  return CARTO_VOYAGER_STYLE
}

const POLYGON_SOURCE_ID = 'search-polygon-source'
const POINTS_SOURCE_ID = 'search-points-source'

export function InteractiveMap({
  region,
  pins,
  properties,
  selectedId,
  hoveredId,
  currency,
  locale,
  activePolygon,
  activeBbox,
  onSelectProperty,
  onHoverProperty,
  onApplyPolygon,
  onApplyBbox,
}: InteractiveMapProps) {
  const copy = UI_COPY[locale]
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<MapLibreMap | null>(null)
  const markersRef = useRef<
    Map<string, { marker: Marker; wrapper: HTMLDivElement; btn: HTMLButtonElement; isPrivate: boolean }>
  >(new Map())
  const drawingModeRef = useRef(false)
  const styleLoadedRef = useRef(false)
  const fallbackTriggeredRef = useRef(false)
  const prevBasemapRef = useRef<BasemapId>('positron')
  const prevRegionRef = useRef<Wave1Region>(region)

  const [basemap, setBasemap] = useState<BasemapId>('positron')
  const [drawingMode, setDrawingMode] = useState(false)
  const [draftCoords, setDraftCoords] = useState<Array<[number, number]>>([])
  const [viewportInfo, setViewportInfo] = useState<{ lat: number; lng: number; zoom: number }>(() => ({
    lng: REGION_VIEWPORTS[region].center[0],
    lat: REGION_VIEWPORTS[region].center[1],
    zoom: REGION_VIEWPORTS[region].zoom,
  }))
  const [viewportMoved, setViewportMoved] = useState(false)

  useEffect(() => {
    drawingModeRef.current = drawingMode
    const canvas = mapRef.current?.getCanvas()
    if (canvas) {
      canvas.style.cursor = drawingMode ? 'crosshair' : ''
    }
  }, [drawingMode])

  const syncPolygonOverlay = useCallback(
    (map: MapLibreMap, poly: Array<[number, number]> | null, draft: Array<[number, number]>) => {
      if (!map.isStyleLoaded()) return

      const ringCoords = draft.length > 0 ? draft : poly ?? []
      type GeoJsonData = Parameters<GeoJSONSource['setData']>[0]
      const polygonFeatures: Array<{
        type: 'Feature'
        properties: Record<string, string>
        geometry:
          | { type: 'Polygon'; coordinates: Array<Array<[number, number]>> }
          | { type: 'LineString'; coordinates: Array<[number, number]> }
      }> = []
      const pointFeatures: Array<{
        type: 'Feature'
        properties: Record<string, never>
        geometry: { type: 'Point'; coordinates: [number, number] }
      }> = []

      if (ringCoords.length >= 3) {
        const closed = [...ringCoords, ringCoords[0]]
        polygonFeatures.push({
          type: 'Feature',
          properties: { mode: draft.length > 0 ? 'draft' : 'active' },
          geometry: {
            type: 'Polygon',
            coordinates: [closed],
          },
        })
      } else if (ringCoords.length === 2) {
        polygonFeatures.push({
          type: 'Feature',
          properties: { mode: 'draft' },
          geometry: {
            type: 'LineString',
            coordinates: ringCoords,
          },
        })
      }

      if (draft.length > 0) {
        for (const pt of draft) {
          pointFeatures.push({
            type: 'Feature',
            properties: {},
            geometry: { type: 'Point', coordinates: pt },
          })
        }
      }

      const polyGeoJson = {
        type: 'FeatureCollection' as const,
        features: polygonFeatures,
      } as GeoJsonData
      const ptsGeoJson = {
        type: 'FeatureCollection' as const,
        features: pointFeatures,
      } as GeoJsonData

      const existingPoly = map.getSource(POLYGON_SOURCE_ID) as GeoJSONSource | undefined
      if (existingPoly) {
        existingPoly.setData(polyGeoJson)
      } else {
        map.addSource(POLYGON_SOURCE_ID, { type: 'geojson', data: polyGeoJson })
        map.addLayer({
          id: 'search-polygon-fill',
          type: 'fill',
          source: POLYGON_SOURCE_ID,
          paint: {
            'fill-color': '#171717',
            'fill-opacity': 0.1,
          },
        })
        map.addLayer({
          id: 'search-polygon-line',
          type: 'line',
          source: POLYGON_SOURCE_ID,
          paint: {
            'line-color': '#171717',
            'line-width': 2,
            'line-dasharray': [3, 2],
          },
        })
      }

      const existingPts = map.getSource(POINTS_SOURCE_ID) as GeoJSONSource | undefined
      if (existingPts) {
        existingPts.setData(ptsGeoJson)
      } else {
        map.addSource(POINTS_SOURCE_ID, { type: 'geojson', data: ptsGeoJson })
        map.addLayer({
          id: 'search-points-circle',
          type: 'circle',
          source: POINTS_SOURCE_ID,
          paint: {
            'circle-radius': 5,
            'circle-color': '#0F5C6E',
            'circle-stroke-width': 2,
            'circle-stroke-color': '#FFFFFF',
          },
        })
      }
    },
    [],
  )

  // Initialize MapLibre GL JS instance once
  useEffect(() => {
    const container = containerRef.current
    if (!container || mapRef.current) return

    const initial = REGION_VIEWPORTS[region]
    const map = new MapLibreMap({
      container,
      style: resolveMapStyle(basemap),
      center: initial.center,
      zoom: initial.zoom,
      attributionControl: { compact: true },
    })

    mapRef.current = map

    const triggerCartoFallback = () => {
      if (!styleLoadedRef.current && !fallbackTriggeredRef.current) {
        fallbackTriggeredRef.current = true
        prevBasemapRef.current = 'carto'
        setBasemap('carto')
        map.setStyle(CARTO_VOYAGER_STYLE)
      }
    }

    const fallbackTimer = window.setTimeout(triggerCartoFallback, 6000)

    map.on('style.load', () => {
      styleLoadedRef.current = true
      window.clearTimeout(fallbackTimer)
      syncPolygonOverlay(map, activePolygon, draftCoords)
    })

    map.on('error', () => {
      triggerCartoFallback()
    })

    map.on('moveend', (evt: { originalEvent?: unknown }) => {
      const c = map.getCenter()
      setViewportInfo({
        lat: Number(c.lat.toFixed(4)),
        lng: Number(c.lng.toFixed(4)),
        zoom: Number(map.getZoom().toFixed(1)),
      })
      if (evt.originalEvent) {
        setViewportMoved(true)
      }
    })

    map.on('click', (e: MapMouseEvent) => {
      if (!drawingModeRef.current) return
      const coord: [number, number] = [
        Number(e.lngLat.lng.toFixed(6)),
        Number(e.lngLat.lat.toFixed(6)),
      ]
      setDraftCoords((prev) => [...prev, coord])
    })

    return () => {
      window.clearTimeout(fallbackTimer)
      for (const item of markersRef.current.values()) {
        item.marker.remove()
      }
      markersRef.current.clear()
      map.remove()
      mapRef.current = null
      styleLoadedRef.current = false
      fallbackTriggeredRef.current = false
    }
  }, [])

  // Switch basemap style ONLY when user actively changes the selector
  useEffect(() => {
    const map = mapRef.current
    if (!map || prevBasemapRef.current === basemap) return
    prevBasemapRef.current = basemap
    styleLoadedRef.current = false
    map.setStyle(resolveMapStyle(basemap))
  }, [basemap])

  // Smoothly fly to selected Wave 1 market when region changes
  useEffect(() => {
    const map = mapRef.current
    if (!map || prevRegionRef.current === region) return
    prevRegionRef.current = region
    const target = REGION_VIEWPORTS[region]
    setViewportMoved(false)
    setDrawingMode(false)
    setDraftCoords([])
    map.flyTo({
      center: target.center,
      zoom: target.zoom,
      duration: 650,
    })
  }, [region])

  // Keep GeoJSON polygon layers synchronized
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (map.isStyleLoaded()) {
      syncPolygonOverlay(map, activePolygon, draftCoords)
    } else {
      map.once('style.load', () => syncPolygonOverlay(map, activePolygon, draftCoords))
    }
  }, [activePolygon, draftCoords, syncPolygonOverlay])

  // Rebuild price markers when pins, currency, or locale change
  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    for (const item of markersRef.current.values()) {
      item.marker.remove()
    }
    markersRef.current.clear()

    for (const pin of pins) {
      const prop = properties.find((p) => p.id === pin.id)
      const converted =
        pin.priceAmount !== null ? convertCurrency(pin.priceAmount, pin.priceCurrency, currency) : null
      const label =
        pin.priceDisplayMode === 'call_for_price' || converted === null
          ? locale === 'ru'
            ? 'По запросу'
            : 'On Request'
          : formatMoney(converted, currency, locale, 'exact')

      const wrapper = document.createElement('div')
      wrapper.style.cursor = 'pointer'

      const btn = document.createElement('button')
      btn.type = 'button'
      btn.textContent = pin.visibility === 'private_client' ? `NDA · ${label}` : label
      btn.title = prop ? `${prop.address.district} (${pin.lat}, ${pin.lng})` : `${pin.lat}, ${pin.lng}`
      btn.className =
        'whitespace-nowrap border px-2.5 py-1 font-mono-num text-[11px] font-medium shadow-sm transition-transform cursor-pointer'

      btn.addEventListener('click', (evt) => {
        if (drawingModeRef.current) return
        evt.stopPropagation()
        onSelectProperty(pin.id)
      })
      btn.addEventListener('mouseenter', () => onHoverProperty(pin.id))
      btn.addEventListener('mouseleave', () => onHoverProperty(null))
      wrapper.appendChild(btn)

      const marker = new Marker({ element: wrapper, anchor: 'center' })
        .setLngLat([pin.lng, pin.lat])
        .addTo(map)

      markersRef.current.set(pin.id, {
        marker,
        wrapper,
        btn,
        isPrivate: pin.visibility === 'private_client',
      })
    }
  }, [pins, properties, currency, locale, onSelectProperty, onHoverProperty])

  // Update active/hover styling strictly on inner button (never mutate wrapper.style.transform used by MapLibre)
  useEffect(() => {
    for (const [id, entry] of markersRef.current.entries()) {
      const highlighted = id === selectedId || id === hoveredId
      if (highlighted) {
        entry.btn.style.backgroundColor = '#171717'
        entry.btn.style.color = '#FFFFFF'
        entry.btn.style.borderColor = '#171717'
        entry.btn.style.transform = 'scale(1.08)'
        entry.wrapper.style.zIndex = '30'
      } else if (entry.isPrivate) {
        entry.btn.style.backgroundColor = '#FFFBEB'
        entry.btn.style.color = '#7C2D12'
        entry.btn.style.borderColor = '#7C2D12'
        entry.btn.style.transform = 'scale(1)'
        entry.wrapper.style.zIndex = '20'
      } else {
        entry.btn.style.backgroundColor = '#FFFFFF'
        entry.btn.style.color = '#171717'
        entry.btn.style.borderColor = 'rgba(23, 23, 23, 0.3)'
        entry.btn.style.transform = 'scale(1)'
        entry.wrapper.style.zIndex = '10'
      }
    }
  }, [selectedId, hoveredId, pins])

  const commitPolygon = () => {
    if (draftCoords.length < 3) return
    onApplyBbox?.(null)
    onApplyPolygon(draftCoords)
    setDrawingMode(false)
    setDraftCoords([])
  }

  const applyPrimeCorePolygon = () => {
    const map = mapRef.current
    if (!map) return
    const b = map.getBounds()
    const padLng = (b.getEast() - b.getWest()) * 0.22
    const padLat = (b.getNorth() - b.getSouth()) * 0.22
    const poly: Array<[number, number]> = [
      [Number((b.getWest() + padLng).toFixed(6)), Number((b.getSouth() + padLat).toFixed(6))],
      [Number((b.getEast() - padLng).toFixed(6)), Number((b.getSouth() + padLat).toFixed(6))],
      [Number((b.getEast() - padLng).toFixed(6)), Number((b.getNorth() - padLat).toFixed(6))],
      [Number((b.getWest() + padLng).toFixed(6)), Number((b.getNorth() - padLat).toFixed(6))],
    ]
    setDrawingMode(false)
    setDraftCoords([])
    onApplyBbox?.(null)
    onApplyPolygon(poly)
  }

  const handleSearchThisArea = () => {
    const map = mapRef.current
    if (!map || !onApplyBbox) return
    const b = map.getBounds()
    const bbox = [
      b.getWest().toFixed(6),
      b.getSouth().toFixed(6),
      b.getEast().toFixed(6),
      b.getNorth().toFixed(6),
    ].join(',')
    onApplyPolygon(null)
    onApplyBbox(bbox)
    setViewportMoved(false)
  }

  const handleResetView = () => {
    const map = mapRef.current
    const target = REGION_VIEWPORTS[region]
    onApplyPolygon(null)
    onApplyBbox?.(null)
    setDrawingMode(false)
    setDraftCoords([])
    setViewportMoved(false)
    map?.flyTo({ center: target.center, zoom: target.zoom, duration: 550 })
  }

  const regionMeta = REGION_VIEWPORTS[region]

  return (
    <div className="relative flex h-full min-h-[480px] flex-col overflow-hidden border border-[#E5E5E0] bg-[#ECEAE4]">
      <div className="z-20 flex flex-wrap items-center justify-between gap-2 border-b border-[#DDDAD2] bg-white/95 px-4 py-2.5 text-xs">
        <div className="flex items-center gap-2 text-[#44403C]">
          <Crosshair className="h-3.5 w-3.5 text-[#78716C]" />
          <span className="font-medium text-[#171717]">{regionMeta.label}</span>
          <span className="text-[#A8A29E]">·</span>
          <span className="font-mono-num text-[#57534E]">
            {pins.length} {locale === 'ru' ? 'объектов' : 'listings'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!drawingMode ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setDrawingMode(true)
                  setDraftCoords([])
                }}
                className="inline-flex items-center gap-1.5 border border-[#D6D3CD] bg-white px-2.5 py-1 text-xs font-medium text-[#171717] hover:bg-[#F5F4F0]"
              >
                <Pencil className="h-3 w-3" />
                {copy.drawArea}
              </button>
              <button
                type="button"
                onClick={applyPrimeCorePolygon}
                className="border border-[#D6D3CD] bg-white px-2.5 py-1 text-xs text-[#44403C] hover:bg-[#F5F4F0]"
              >
                {locale === 'ru' ? 'Центр вида' : 'Prime Core'}
              </button>
              {(activePolygon || activeBbox) && (
                <button
                  type="button"
                  onClick={handleResetView}
                  className="inline-flex items-center gap-1 bg-[#171717] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#2E2E2B]"
                >
                  <RotateCcw className="h-3 w-3" />
                  {copy.clearArea}
                </button>
              )}
            </>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-[#57534E]">
                {locale === 'ru'
                  ? `Кликните на карте: ${draftCoords.length} (мин. 3)`
                  : `Click map: ${draftCoords.length} pts (min 3)`}
              </span>
              <button
                type="button"
                disabled={draftCoords.length < 3}
                onClick={commitPolygon}
                className="bg-[#171717] px-2.5 py-1 text-xs font-medium text-white disabled:opacity-40"
              >
                {locale === 'ru' ? 'Применить' : 'Apply ST_Within'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setDrawingMode(false)
                  setDraftCoords([])
                }}
                className="border border-[#D6D3CD] bg-white px-2 py-1 text-xs text-[#44403C]"
              >
                {locale === 'ru' ? 'Отмена' : 'Cancel'}
              </button>
            </div>
          )}

          <div className="flex items-center border border-[#D6D3CD] bg-white">
            <Layers className="ml-2 h-3 w-3 text-[#78716C]" />
            <select
              aria-label="Map Tile Style"
              value={basemap}
              onChange={(e) => setBasemap(e.target.value as BasemapId)}
              className="bg-transparent px-1.5 py-1 text-[11px] font-medium text-[#171717] focus:outline-none"
            >
              <option value="positron">OpenFreeMap Light</option>
              <option value="liberty">OpenFreeMap Streets</option>
              <option value="carto">CARTO Voyager</option>
            </select>
          </div>

          <div className="flex items-center border border-[#D6D3CD] bg-white">
            <button
              type="button"
              aria-label="Zoom in"
              onClick={() => mapRef.current?.zoomIn()}
              className="p-1 text-[#44403C] hover:bg-[#F5F4F0]"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-label="Zoom out"
              onClick={() => mapRef.current?.zoomOut()}
              className="border-l border-[#D6D3CD] p-1 text-[#44403C] hover:bg-[#F5F4F0]"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      <div className="relative flex-1 min-h-[420px] w-full">
        <div ref={containerRef} className="absolute inset-0 h-full w-full" />

        {viewportMoved && onApplyBbox && !drawingMode && (
          <div className="pointer-events-auto absolute left-1/2 top-3 z-20 -translate-x-1/2">
            <button
              type="button"
              onClick={handleSearchThisArea}
              className="inline-flex items-center gap-1.5 border border-[#171717] bg-white px-3.5 py-1.5 text-xs font-medium text-[#171717] shadow-md hover:bg-[#171717] hover:text-white"
            >
              <Search className="h-3.5 w-3.5" />
              {locale === 'ru' ? 'Искать в этой области' : 'Search This Area'}
            </button>
          </div>
        )}

        <div className="pointer-events-none absolute bottom-2 left-2 z-10 border border-[#D6D3CD]/80 bg-white/90 px-2 py-0.5 font-mono-num text-[10px] text-[#57534E]">
          MapLibre GL · {viewportInfo.lat.toFixed(4)}°N, {viewportInfo.lng.toFixed(4)}°E · z{viewportInfo.zoom}
        </div>
      </div>
    </div>
  )
}

export default InteractiveMap
