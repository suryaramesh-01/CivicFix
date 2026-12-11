import { useEffect } from 'react';
import L from 'leaflet';
import { MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet';

const createPinIcon = (color = '#b44323') =>
  L.divIcon({
    className: 'civicfix-map-pin',
    html: `<div style="width:28px;height:28px;border-radius:9999px 9999px 9999px 0;background:${color};transform:rotate(-45deg);border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;"><div style="width:8px;height:8px;border-radius:9999px;background:#fff;transform:rotate(45deg);"></div></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 28],
    popupAnchor: [0, -28],
  });

function RecenterMap({ lat, lng }) {
  const map = useMap();
  useEffect(() => {
    map.setView([lat, lng]);
  }, [lat, lng, map]);
  return null;
}

function ClickHandler({ onPick }) {
  useMapEvents({
    click(e) {
      onPick(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
    },
  });
  return null;
}

const DEFAULT_LAT = Number(import.meta.env.VITE_DEFAULT_MAP_LAT) || 13.0827;
const DEFAULT_LNG = Number(import.meta.env.VITE_DEFAULT_MAP_LNG) || 80.2707;

export function LeafletMap({
  markers = [],
  centerLat,
  centerLng,
  zoom = 13,
  height = 280,
  interactivePick = false,
  onPickLocation,
}) {
  const firstValid = markers.find((m) => Number.isFinite(m.lat) && Number.isFinite(m.lng));
  const lat = centerLat ?? firstValid?.lat ?? DEFAULT_LAT;
  const lng = centerLng ?? firstValid?.lng ?? DEFAULT_LNG;

  const getPinColor = (status) => {
    if (status === 'Resolved' || status === 'Closed') return '#216e4e';
    if (status === 'Rejected' || status === 'Reopened') return '#a4262c';
    if (status === 'Ongoing' || status === 'Resolution Submitted') return '#b44323';
    return '#1d3557';
  };

  return (
    <div className="cf-map-box" style={{ height }}>
      <MapContainer center={[lat, lng]} zoom={zoom} style={{ width: '100%', height: '100%' }} scrollWheelZoom={false}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <RecenterMap lat={lat} lng={lng} />
        {interactivePick && onPickLocation && <ClickHandler onPick={onPickLocation} />}

        {markers.map((marker) => (
          <Marker
            key={marker.id}
            position={[marker.lat, marker.lng]}
            icon={createPinIcon(getPinColor(marker.status))}
          >
            <Popup>
              <div style={{ minWidth: 160, fontSize: 12 }}>
                {marker.code && <p style={{ fontWeight: 700, color: '#1d3557', margin: '0 0 2px' }}>{marker.code}</p>}
                <p style={{ fontWeight: 600, margin: '0 0 2px' }}>{marker.title}</p>
                {marker.locationName && <p style={{ color: '#555c66', margin: '0 0 2px' }}>{marker.locationName}</p>}
                {marker.status && <p style={{ color: '#b44323', fontWeight: 600, margin: '0 0 4px' }}>Status: {marker.status}</p>}
                {marker.onSelect && (
                  <button
                    type="button"
                    onClick={() => marker.onSelect(marker.id)}
                    style={{ background: 'none', border: 'none', padding: 0, color: '#1d3557', fontWeight: 700, textDecoration: 'underline', cursor: 'pointer' }}
                  >
                    Open Details
                  </button>
                )}
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
