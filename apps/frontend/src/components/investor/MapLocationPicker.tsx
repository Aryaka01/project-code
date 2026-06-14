"use client";

import React, { useMemo, useState, useEffect, useRef } from 'react';
import './MapLocationPicker.css';

type MapLocationPickerProps = {
  latitude?: number | null;
  longitude?: number | null;
  onChange: (latitude: number, longitude: number) => void;
  disabled?: boolean;
  showMap?: boolean;
  showButton?: boolean;
};

const DEFAULT_CENTER = { latitude: 19.9998, longitude: 73.7898 }; // Nashik center fallback
const MAP_ZOOM = 16;

function clampLatitude(value: number) {
  return Math.max(-90, Math.min(90, value));
}

function clampLongitude(value: number) {
  const normalized = ((value + 180) % 360 + 360) % 360 - 180;
  return normalized;
}

function degToRad(value: number) {
  return (value * Math.PI) / 180;
}

function radToDeg(value: number) {
  return (value * 180) / Math.PI;
}

function lonToTileX(lon: number, zoom: number) {
  return ((lon + 180) / 360) * Math.pow(2, zoom);
}

function latToTileY(lat: number, zoom: number) {
  const latRad = degToRad(lat);
  return (
    (1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2
  ) * Math.pow(2, zoom);
}

function tileXToLon(x: number, zoom: number) {
  return (x / Math.pow(2, zoom)) * 360 - 180;
}

function tileYToLat(y: number, zoom: number) {
  const n = Math.PI - (2 * Math.PI * y) / Math.pow(2, zoom);
  return radToDeg(Math.atan(Math.sinh(n)));
}

function isValidCoordinate(lat?: number | null, lon?: number | null) {
  if (lat === undefined || lon === undefined || lat === null || lon === null) return false;
  if (Number.isNaN(lat) || Number.isNaN(lon)) return false;
  return lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180;
}

function roundToPrecision(value: number, decimals = 6) {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

export default function MapLocationPicker({ latitude, longitude, onChange, disabled, showMap, showButton }: MapLocationPickerProps) {
  const [statusMessage, setStatusMessage] = useState<string>('Click the map or press Detect my current location.');
  const [isDetecting, setIsDetecting] = useState(false);
  const shouldShowMap = showMap !== false;
  const shouldShowButton = showButton !== false;

  const hasValidCoordinates = isValidCoordinate(latitude, longitude);
  const currentCenter = useMemo(() => {
    if (hasValidCoordinates) {
      return { latitude: latitude as number, longitude: longitude as number };
    }
    return DEFAULT_CENTER;
  }, [hasValidCoordinates, latitude, longitude]);


  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<any>(null);
  const markerRef = useRef<any>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const ensureLeaflet = () => {
      return new Promise<void>((resolve, reject) => {
        if ((window as any).L) return resolve();

        const cssId = 'leaflet-css';
        if (!document.getElementById(cssId)) {
          const link = document.createElement('link');
          link.id = cssId;
          link.rel = 'stylesheet';
          link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
          document.head.appendChild(link);
        }

        const scriptId = 'leaflet-js';
        if (document.getElementById(scriptId)) {
          const checkL = () => (window as any).L ? resolve() : setTimeout(checkL, 50);
          return checkL();
        }

        const script = document.createElement('script');
        script.id = scriptId;
        script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
        script.async = true;
        script.onload = () => resolve();
        script.onerror = () => reject(new Error('Failed to load Leaflet'));
        document.body.appendChild(script);
      });
    };

    if (!shouldShowMap) return undefined;

    let mounted = true;
    ensureLeaflet()
      .then(() => {
        if (!mounted || !mapContainerRef.current) return;
        const L = (window as any).L;
        if (mapRef.current) return; // already initialized

        mapRef.current = L.map(mapContainerRef.current, { zoomControl: true, attributionControl: false }).setView([currentCenter.latitude, currentCenter.longitude], MAP_ZOOM);

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '© OpenStreetMap contributors',
        }).addTo(mapRef.current);

        const pinHtml = `
          <div class="map-location-picker__marker">
            <svg viewBox="0 0 40 56" class="map-location-picker__marker-svg">
              <path d="M20 0C12.268 0 6 6.268 6 14c0 9.195 12 26 14 30 2-4 14-20.805 14-30 0-7.732-6.268-14-14-14Z" fill="#ef4444" />
              <circle cx="20" cy="16" r="8" fill="#ffffff" />
            </svg>
          </div>`;

        markerRef.current = L.marker([currentCenter.latitude, currentCenter.longitude], {
          icon: L.divIcon({ className: '', html: pinHtml, iconSize: [36, 48], iconAnchor: [18, 48] }),
          interactive: false,
        }).addTo(mapRef.current);

        mapRef.current.on('click', (e: any) => {
          const lat = e.latlng.lat;
          const lon = e.latlng.lng;
          const safeLat = clampLatitude(roundToPrecision(lat));
          const safeLon = clampLongitude(roundToPrecision(lon));
          onChange(safeLat, safeLon);
          setStatusMessage('Location selected on map. Latitude and Longitude updated.');
          if (markerRef.current) markerRef.current.setLatLng([safeLat, safeLon]);
        });
      })
      .catch(() => {
        setStatusMessage('Unable to load map resources. Using fallback.');
      });

    return () => {
      mounted = false;
      try {
        if (mapRef.current) {
          mapRef.current.remove();
          mapRef.current = null;
        }
      } catch (e) {
        /* ignore cleanup errors */
      }
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!shouldShowMap) return;
    if ((window as any).L && mapRef.current && hasValidCoordinates) {
      mapRef.current.setView([currentCenter.latitude, currentCenter.longitude], MAP_ZOOM);
      if (markerRef.current) markerRef.current.setLatLng([currentCenter.latitude, currentCenter.longitude]);
    }
  }, [hasValidCoordinates, currentCenter.latitude, currentCenter.longitude, shouldShowMap]);

  const detectLocation = () => {
    if (disabled || isDetecting) return;
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setStatusMessage('Geolocation is not supported by this browser.');
      return;
    }

    setIsDetecting(true);
    setStatusMessage('Requesting location permission...');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude: lat, longitude: lon } = position.coords;
        const safeLat = clampLatitude(lat);
        const safeLon = clampLongitude(lon);
        onChange(roundToPrecision(safeLat), roundToPrecision(safeLon));
        setStatusMessage('Location detected. You may adjust the pin or edit the values.');
        setTimeout(() => setIsDetecting(false), 500);
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) {
          setStatusMessage('Location permission denied. Please allow browser location access or enter coordinates manually.');
        } else {
          setStatusMessage('Unable to detect location. Please enter coordinates or tap the map.');
        }
        setIsDetecting(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      },
    );
  };

  // Map clicks handled by Leaflet map when available

  return (
    <div className="map-location-picker">
      <div className="map-location-picker__content">
        {shouldShowButton && (
          <div className="d-flex flex-column flex-md-row align-items-stretch gap-3 mb-1">
            <button
              type="button"
              onClick={detectLocation}
              disabled={disabled}
              className="map-location-picker__button"
            >
              <i className="pi pi-map-marker map-location-picker__button-icon" />
              Detect my current location
            </button>
          </div>
        )}

        {shouldShowMap && (
          <div className="map-location-picker__map">
            <div ref={mapContainerRef} className="map-location-picker__map-container" />
          </div>
        )}

        {/* Intentionally not rendering status/info lines here per request */}
      </div>
    </div>
  );
}
