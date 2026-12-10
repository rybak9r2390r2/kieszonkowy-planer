// gpx.js — generator pliku GPX z pts + mini-profil wysokości SVG
"use strict";

// Escapowanie XML
function gpxEscapeXML(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

// Generuj plik GPX z pojedynczego odcinka outdoor
function gpxGeneruj(outdoor, filename) {
  if (!outdoor.pts || outdoor.pts.length === 0) {
    linkiToast("Brak punktów trasy");
    return;
  }

  const trkpts = outdoor.pts.map(pt => {
    const ele = pt[2] != null ? `\n        <ele>${pt[2]}</ele>` : "";
    return `      <trkpt lat="${pt[0]}" lon="${pt[1]}">${ele}\n      </trkpt>`;
  }).join("\n");

  const trkName = gpxEscapeXML(`${outdoor.from} → ${outdoor.to}`);

  const gpx = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Kieszonkowy Planer" xmlns="http://www.topografix.com/GPX/1/1">
  <trk>
    <name>${trkName}</name>
    <trkseg>
${trkpts}
    </trkseg>
  </trk>
</gpx>`;

  const blob = new Blob([gpx], { type: "application/gpx+xml" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename || `${outdoor.from}-${outdoor.to}.gpx`.replace(/[^a-zA-Z0-9-]/g, "_");
  a.click();
  URL.revokeObjectURL(url);

  linkiToast("Pobrano GPX");
}

// Generuj plik GPX całego dnia (wszystkie odcinki outdoor jako osobne <trkseg>)
function gpxGenerujDzien(day) {
  const outdoorItems = day.items.filter(item => item.kind === "outdoor" && item.pts && item.pts.length > 0);

  if (outdoorItems.length === 0) {
    linkiToast("Brak tras w tym dniu");
    return;
  }

  const trksegs = outdoorItems.map(outdoor => {
    const trkpts = outdoor.pts.map(pt => {
      const ele = pt[2] != null ? `\n        <ele>${pt[2]}</ele>` : "";
      return `      <trkpt lat="${pt[0]}" lon="${pt[1]}">${ele}\n      </trkpt>`;
    }).join("\n");

    return `    <trkseg>
${trkpts}
    </trkseg>`;
  }).join("\n");

  const trkName = gpxEscapeXML(`Trasy ${day.date}`);

  const gpx = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Kieszonkowy Planer" xmlns="http://www.topografix.com/GPX/1/1">
  <trk>
    <name>${trkName}</name>
${trksegs}
  </trk>
</gpx>`;

  const blob = new Blob([gpx], { type: "application/gpx+xml" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `trasa-${day.date}.gpx`;
  a.click();
  URL.revokeObjectURL(url);

  linkiToast(`Pobrano GPX dnia (${outdoorItems.length} tras)`);
}

// Narysuj mini-profil wysokości SVG z pts (z podpisem min → max)
function gpxProfilSVG(pts, width = 200, height = 60) {
  if (!pts || pts.length < 2) return "";

  // Odfiltruj punkty z wysokością (pt[2] != null)
  const ptsWithEle = pts.filter(pt => pt[2] != null);
  if (ptsWithEle.length < 2) return ""; // Brak danych wysokości

  const elevations = ptsWithEle.map(pt => pt[2]);
  const minEle = Math.min(...elevations);
  const maxEle = Math.max(...elevations);
  const rangeEle = maxEle - minEle;

  if (rangeEle === 0) return ""; // Płaski teren

  // Mapuj punkty na współrzędne SVG (z marginesem 4 px góra/dół + 16 px dół na podpis)
  const marginTop = 4;
  const marginBottom = 20;
  const drawHeight = height - marginTop - marginBottom;

  const points = ptsWithEle.map((pt, i) => {
    const x = (i / (ptsWithEle.length - 1)) * width;
    const y = marginTop + drawHeight - ((pt[2] - minEle) / rangeEle) * drawHeight;
    return `${x},${y}`;
  }).join(" ");

  // Podpis min → max pod wykresem
  const labelY = height - 4;
  const labelText = `${Math.round(minEle)} m → ${Math.round(maxEle)} m`;

  return `
    <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" class="profil-svg">
      <polyline points="${points}" fill="none" stroke="#3F52E3" stroke-width="2" />
      <text x="${width / 2}" y="${labelY}" text-anchor="middle" font-size="10" fill="var(--text-secondary)">${labelText}</text>
    </svg>
  `;
}
