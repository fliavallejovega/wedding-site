"use client";

import { useState } from "react";
import { MapPin, Search, Loader2, ExternalLink } from "lucide-react";

interface VenueMapPickerProps {
  label: string;
  /** form field names for address, lat, lng */
  addressKey: string;
  latKey: string;
  lngKey: string;
  initialAddress?: string;
  initialLat?: string;
  initialLng?: string;
}

export function VenueMapPicker({
  label,
  addressKey,
  latKey,
  lngKey,
  initialAddress = "",
  initialLat = "",
  initialLng = "",
}: VenueMapPickerProps) {
  const [address, setAddress] = useState(initialAddress);
  const [lat, setLat] = useState(initialLat);
  const [lng, setLng] = useState(initialLng);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasCoords = lat && lng;

  async function geocode() {
    if (!address.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}&limit=1`,
        { headers: { "Accept-Language": "es" } }
      );
      const data = await res.json();
      if (!data.length) throw new Error("No se encontró la dirección. Intenta ser más específico.");
      setLat(parseFloat(data[0].lat).toFixed(6));
      setLng(parseFloat(data[0].lon).toFixed(6));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  const mapsUrl = hasCoords
    ? `https://maps.google.com/maps?q=${lat},${lng}&output=embed`
    : address
    ? `https://maps.google.com/maps?q=${encodeURIComponent(address)}&output=embed`
    : null;

  return (
    <div className="space-y-3 p-4 border border-neutral-200 rounded-xl bg-neutral-50">
      <div className="flex items-center gap-2">
        <MapPin className="h-4 w-4 text-neutral-500" />
        <p className="text-sm font-medium text-neutral-700">{label}</p>
      </div>

      {/* Address + geocode */}
      <div>
        <label className="block text-xs text-neutral-500 mb-1">Dirección</label>
        <div className="flex gap-2">
          <textarea
            name={addressKey}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            rows={2}
            placeholder="Ej: Jardines del Valle, Calle 5 Norte, Ciudad"
            className="flex-1 border border-neutral-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-neutral-400 resize-none bg-white"
          />
          <button
            type="button"
            onClick={geocode}
            disabled={loading || !address.trim()}
            title="Buscar coordenadas automáticamente"
            className="shrink-0 flex items-center gap-1.5 px-3 py-2 bg-neutral-900 text-white text-xs rounded-lg hover:bg-neutral-700 disabled:opacity-40 self-start"
          >
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
            Geocodificar
          </button>
        </div>
        {error && <p className="text-xs text-red-500 mt-1">{error}</p>}
      </div>

      {/* Lat/Lng inputs */}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="block text-xs text-neutral-500 mb-1">Latitud</label>
          <input
            type="text"
            name={latKey}
            value={lat}
            onChange={(e) => setLat(e.target.value)}
            placeholder="19.432608"
            className="w-full border border-neutral-200 rounded-lg px-3 py-1.5 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-neutral-400 bg-white"
          />
        </div>
        <div>
          <label className="block text-xs text-neutral-500 mb-1">Longitud</label>
          <input
            type="text"
            name={lngKey}
            value={lng}
            onChange={(e) => setLng(e.target.value)}
            placeholder="-99.133208"
            className="w-full border border-neutral-200 rounded-lg px-3 py-1.5 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-neutral-400 bg-white"
          />
        </div>
      </div>

      {/* Map preview */}
      {mapsUrl && (
        <div className="relative rounded-xl overflow-hidden border border-neutral-200" style={{ height: 220 }}>
          <iframe
            src={mapsUrl}
            width="100%"
            height="100%"
            style={{ border: 0 }}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            title={`Mapa: ${label}`}
          />
          {hasCoords && (
            <a
              href={`https://maps.google.com/?q=${lat},${lng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-2 py-1 bg-white/90 text-xs text-neutral-700 rounded shadow hover:bg-white"
            >
              <ExternalLink className="h-3 w-3" />
              Abrir en Google Maps
            </a>
          )}
        </div>
      )}

      {hasCoords && (
        <p className="text-xs text-green-600 flex items-center gap-1">
          <MapPin className="h-3 w-3" />
          Coordenadas guardadas · los invitados podrán abrirlo en Google Maps, Apple Maps o Waze
        </p>
      )}
    </div>
  );
}
