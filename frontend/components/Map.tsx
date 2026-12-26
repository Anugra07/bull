"use client";
import { useEffect, useState } from "react";
import {
  MapContainer,
  TileLayer,
  ImageOverlay,
  GeoJSON,
  Polyline,
  CircleMarker,
  useMapEvents,
  ScaleControl,
} from "react-leaflet";
import L from "leaflet";
import { Plus, Minus, LocateFixed, X, MapPin } from "lucide-react";
import { bounds, grid, Shape, Point, Report } from "@/lib/parcel";
const aerialBounds = L.latLngBounds([12.425, 75.802], [12.565, 75.946]);
function BaseMap() {
  const [loaded, ready] = useState(false);
  const [failed, fail] = useState(false);
  const [outside, setOutside] = useState(false);
  const map = useMapEvents({
    moveend() {
      setOutside(!aerialBounds.contains(map.getBounds()));
    },
    resize() {
      setOutside(!aerialBounds.contains(map.getBounds()));
    },
  });
  return (
    <>
      {(failed || outside) && (
        <TileLayer
          attribution='&copy; <a href="https://openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
      )}
      {!failed && (
        <ImageOverlay
          url="/harangi.webp"
          bounds={aerialBounds}
          className="satellite"
          attribution="Modified Copernicus Sentinel data 2025"
          eventHandlers={{
            load: () => {
              if (!loaded) {
                ready(true);
                setOutside(!aerialBounds.contains(map.getBounds()));
              }
            },
            error: () => fail(true),
          }}
        />
      )}
    </>
  );
}
type Props = {
  shape: Shape | null;
  report?: Report;
  drawing: boolean;
  points: Point[];
  add: (p: Point) => void;
  heat: boolean;
};
function fit(map: L.Map, s: Shape) {
  const [w, b, e, t] = bounds(s);
  map.fitBounds(
    [
      [b, w],
      [t, e],
    ],
    {
      padding: [
        Math.min(map.getSize().x * 0.19, 135),
        Math.min(map.getSize().y * 0.23, 145),
      ],
      animate: false,
      maxZoom: 16,
    },
  );
}
function Controls({ shape, drawing, add, report, heat }: Props) {
  const [locate, setLocate] = useState(false);
  const [message, setMessage] = useState("");
  const map = useMapEvents({
    click(e) {
      if ((e.originalEvent.target as Element)?.closest(".mapzoom,.locate"))
        return;
      if (drawing) add([e.latlng.lng, e.latlng.lat]);
    },
  });
  useEffect(() => {
    const observer = new ResizeObserver(() => {
      map.invalidateSize();
      if (shape) fit(map, shape);
    });
    observer.observe(map.getContainer());
    if (shape) fit(map, shape);
    return () => observer.disconnect();
  }, [map, shape]);
  useEffect(() => {
    if (!heat || !report || !shape) return;
    const xs = report.cells.map((c) => c[0]),
      ys = report.cells.map((c) => c[1]);
    const x = Math.min(...xs),
      y = Math.min(...ys),
      w = Math.max(...xs) - x + 1,
      h = Math.max(...ys) - y + 1;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d")!;
    report.cells.forEach(([i, j, v]) => {
      ctx.fillStyle = ["#f9efaa", "#a6d77a", "#49b297", "#226b61", "#0a3532"][
        Math.min(4, Math.floor(v / 50))
      ];
      ctx.fillRect(i - x, j - y, 1, 1);
    });
    const layer = L.imageOverlay(
      canvas.toDataURL(),
      [
        [90 - (y + h) / grid, x / grid - 180],
        [90 - y / grid, (x + w) / grid - 180],
      ],
      { className: "heat", opacity: 0.91 },
    ).addTo(map);
    return () => {
      layer.remove();
    };
  }, [report, shape, heat, map]);
  return (
    <>
      <div className="mapzoom">
        <button
          title="Go to coordinates"
          aria-label="Go to coordinates"
          onClick={() => setLocate(!locate)}
        >
          <MapPin />
        </button>
        <button
          title="Fit parcel"
          aria-label="Fit parcel"
          onClick={() =>
            shape ? fit(map, shape) : map.setView([12.48, 75.85], 13)
          }
        >
          <LocateFixed />
        </button>
        <button
          title="Zoom in"
          aria-label="Zoom in"
          onClick={() => map.zoomIn()}
        >
          <Plus />
        </button>
        <button
          title="Zoom out"
          aria-label="Zoom out"
          onClick={() => map.zoomOut()}
        >
          <Minus />
        </button>
      </div>
      {locate && (
        <form
          className="locate"
          onSubmit={(e) => {
            e.preventDefault();
            const values = String(new FormData(e.currentTarget).get("coords"))
              .split(",")
              .map((v) => (v.trim() ? Number(v) : NaN));
            const [lat, lon] = values;
            if (
              values.length !== 2 ||
              !(Math.abs(lat) <= 80 && Math.abs(lon) <= 180)
            ) {
              setMessage("Use latitude, longitude.");
              return;
            }
            map.setView([lat, lon], 14);
            setLocate(false);
            setMessage("");
          }}
        >
          <label>
            Latitude, longitude
            <input name="coords" placeholder="12.477, 75.851" required />
          </label>
          <button className="dark">Go</button>
          <button
            type="button"
            aria-label="Close"
            onClick={() => setLocate(false)}
          >
            <X />
          </button>
          {message && <span role="alert">{message}</span>}
        </form>
      )}
    </>
  );
}
export default function ParcelMap(props: Props) {
  const { shape, points } = props;
  const path = points.map(([x, y]) => [y, x] as Point);
  return (
    <MapContainer
      center={[12.478, 75.85]}
      zoomSnap={0.1}
      zoomDelta={0.7}
      zoom={13}
      zoomControl={false}
      doubleClickZoom={false}
    >
      <BaseMap />
      {shape && (
        <GeoJSON
          key={JSON.stringify(shape)}
          data={shape}
          interactive={false}
          style={{
            color: "#d0ff61",
            weight: 3,
            fillColor: "#bfff61",
            fillOpacity: props.heat ? 0 : 0.16,
          }}
        />
      )}
      {points.length > 0 && (
        <Polyline positions={path} color="#16483a" weight={4} />
      )}
      {points.map(([x, y], i) => (
        <CircleMarker
          key={i}
          center={[y, x]}
          radius={5}
          color="#143f36"
          fillColor="#ddff68"
          fillOpacity={1}
          interactive={false}
        />
      ))}
      <ScaleControl imperial={false} />
      <Controls {...props} />
    </MapContainer>
  );
}
