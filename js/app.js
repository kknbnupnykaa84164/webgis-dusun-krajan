document.addEventListener("DOMContentLoaded", function() {
    fetch("navbar.html")
        .then(response => response.text())
        .then(data => {
            document.getElementById("navbar-container").innerHTML = data;
            
            var currentPage = window.location.pathname.split("/").pop();
            if (currentPage === "") currentPage = "index.html";
            
            var navLinks = document.querySelectorAll(".navbar-nav a");
            navLinks.forEach(link => {
                if (link.getAttribute("data-target") === currentPage) {
                    link.classList.add("active");
                } else {
                    link.classList.remove("active");
                }
            });
        });
});

function toggleMenu() {
    var nav = document.getElementById('navbar-nav');
    if (nav) nav.classList.toggle('show');
}

function toggleSidebar(event) {
    if (event) {
        event.stopPropagation();
    }
    var panel = document.getElementById('sidebar-panel');
    if (panel) {
        panel.classList.toggle('active');
    }
}

function closeSidebar() {
    var panel = document.getElementById('sidebar-panel');
    if (panel) {
        panel.classList.remove('active');
    }
}

var map = L.map('map', {
    zoomControl: false, maxZoom: 28, minZoom: 1
}).fitBounds([[-7.647124040365709,110.28240546441927],[-7.642355696102588,110.28646352735366]]);

map.getContainer().removeAttribute('tabindex');
map.getContainer().addEventListener('click', function(e) {
    e.stopPropagation();
});

map.attributionControl.setPrefix('<a href="https://github.com/qgis2web/qgis2web" target="_blank">qgis2web</a> &middot; <a href="https://leafletjs.com">Leaflet</a> &middot; <a href="https://qgis.org">QGIS</a>');
var autolinker = new Autolinker({truncate: {length: 30, location: 'smart'}});

var layer_OSM = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap'
}).addTo(map);

var layer_EsriSatelit = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 19,
    attribution: 'Tiles &copy; Esri'
});

function removeEmptyRowsFromPopupContent(content, feature) {
    var tempDiv = document.createElement('div');
    tempDiv.innerHTML = content;
    var rows = tempDiv.querySelectorAll('tr');
    for (var i = 0; i < rows.length; i++) {
        var td = rows[i].querySelector('td.visible-with-data');
        var key = td ? td.id : '';
        if (td && td.classList.contains('visible-with-data') && feature.properties[key] == null) {
            rows[i].parentNode.removeChild(rows[i]);
        }
    }
    return tempDiv.innerHTML;
}

function addClassToPopupIfMedia(content, popup) {
    var tempDiv = document.createElement('div');
    tempDiv.innerHTML = content;
    var imgTd = tempDiv.querySelector('td img');
    if (imgTd) {
        var src = imgTd.getAttribute('src');
        if (/\.(jpg|jpeg|png|gif|bmp|webp|avif)$/i.test(src)) {
            popup._contentNode.classList.add('media');
            var img = popup._contentNode.querySelector('td img');
            if (img) {
                if (img.complete && img.naturalHeight > 0) { popup.update(); } 
                else {
                    img.addEventListener('load', function() { popup.update(); });
                    img.addEventListener('error', function() { popup.update(); });
                }
            }
        }
    }
}

var zoomControl = L.control.zoom({ position: 'topleft' }).addTo(map);

var PanelControl = L.Control.extend({
    options: { position: 'topleft' },
    onAdd: function (map) {
        var container = L.DomUtil.create('div', 'leaflet-bar leaflet-control leaflet-control-panel-btn');
        var button = L.DomUtil.create('a', '', container);
        button.href = '#';
        button.title = 'Layer & Controls';
        button.role = 'button';
        button.innerHTML = '<i class="fas fa-cog"></i>';

        L.DomEvent.disableClickPropagation(button);
        L.DomEvent.on(button, 'click', function (e) {
            L.DomEvent.preventDefault(e);
            toggleSidebar(e);
        });

        return container;
    }
});
map.addControl(new PanelControl());

var LocateControl = L.Control.extend({
    options: { position: 'topleft' },
    onAdd: function (map) {
        var container = L.DomUtil.create('div', 'leaflet-bar leaflet-control leaflet-control-locate-btn');
        var button = L.DomUtil.create('a', '', container);
        button.href = '#';
        button.title = 'Lokasi Saya Saat Ini';
        button.role = 'button';
        button.innerHTML = '<i class="fas fa-crosshairs"></i>';

        L.DomEvent.disableClickPropagation(button);
        L.DomEvent.on(button, 'click', function (e) {
            L.DomEvent.preventDefault(e);
            locateUser();
        });

        return container;
    }
});
map.addControl(new LocateControl());

var ClearRouteControl = L.Control.extend({
    options: { position: 'topleft' },
    onAdd: function (map) {
        var container = L.DomUtil.create('div', 'leaflet-bar leaflet-control leaflet-control-clear-route-btn');
        var button = L.DomUtil.create('a', '', container);
        button.href = '#';
        button.title = 'Batalkan Rute';
        button.role = 'button';
        button.innerHTML = '<i class="fas fa-times-circle"></i>';

        L.DomEvent.disableClickPropagation(button);
        L.DomEvent.on(button, 'click', function (e) {
            L.DomEvent.preventDefault(e);
            clearRoute();
        });

        return container;
    }
});
var clearRouteControlInstance = new ClearRouteControl();
map.addControl(clearRouteControlInstance);

var redMarkerIcon = L.icon({
    iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41]
});

var userLocationMarker = null;
var userLatLng = null;
var routingControl = null;

function locateUser() {
    map.locate({
        setView: true,
        maxZoom: 18,
    });
    var sidebar = document.getElementById('sidebar-panel');
    if (sidebar) sidebar.classList.remove('active');
}

map.on('locationfound', function(e) {
    userLatLng = e.latlng;
    var accuracyMeters = Math.round(e.accuracy);

    if (userLocationMarker) {
        map.removeLayer(userLocationMarker);
    }

    userLocationMarker = L.marker(e.latlng, { icon: redMarkerIcon })
        .addTo(map)
        .bindPopup("<b>Lokasi Anda Saat Ini</b><br>Tingkat Akurasi: ±" + accuracyMeters + " meter")
        .openPopup();
});

map.on('locationerror', function(e) {
    alert("Gagal mendeteksi lokasi Anda: " + e.message);
});

function calculateInAppRoute(destLat, destLng) {
    if (!userLatLng) {
        alert("Mendeteksi lokasi Anda terlebih dahulu...");
        map.locate({ setView: false, enableHighAccuracy: true });
        map.once('locationfound', function(e) {
            userLatLng = e.latlng;
            drawRoute(userLatLng.lat, userLatLng.lng, destLat, destLng);
        });
    } else {
        drawRoute(userLatLng.lat, userLatLng.lng, destLat, destLng);
    }
}

function drawRoute(startLat, startLng, destLat, destLng) {
    if (routingControl) {
        map.removeControl(routingControl);
    }

    routingControl = L.Routing.control({
        waypoints: [
            L.latLng(startLat, startLng),
            L.latLng(destLat, destLng)
        ],
        router: L.Routing.osrmv1({
            serviceUrl: 'https://router.project-osrm.org/route/v1',
            language: 'id'
        }),
        routeWhileDragging: false,
        addWaypoints: false,
        collapsible: true,
        showAlternatives: false,
        createMarker: function() { return null; },
        lineOptions: {
            styles: [{ color: '#0284c7', opacity: 0.85, weight: 6 }]
        }
    }).addTo(map);

    routingControl.on('routesfound', function(e) {
        var clearBtnEl = document.querySelector('.leaflet-control-clear-route-btn');
        if (clearBtnEl) {
            clearBtnEl.style.display = 'block';
        }
    });

    map.closePopup();
}

function clearRoute() {
    if (routingControl) {
        map.removeControl(routingControl);
        routingControl = null;
    }
    var clearBtnEl = document.querySelector('.leaflet-control-clear-route-btn');
    if (clearBtnEl) {
        clearBtnEl.style.display = 'none';
    }
}

var bounds_group = new L.featureGroup([]);
function setBounds() {}

// ==========================================================
// LAYER 0: MASKING (100% BENAR: MENUTUPI LUAR DUSUN KRAJAN)
// ==========================================================
var layer_Masking = null;
try {
    if (typeof json_BatasDesaKrajanOpacity0_1 !== 'undefined' && json_BatasDesaKrajanOpacity0_1.features.length > 0) {
        // PERBAIKAN KRUSIAL: Koordinat bumi wajib [Longitude, Latitude] (-180 sampai 180, -90 sampai 90)
        var outerRing = [[-180, -90], [180, -90], [180, 90], [-180, 90], [-180, -90]];
        var holes = [];

        json_BatasDesaKrajanOpacity0_1.features.forEach(function(feat) {
            if (feat.geometry && feat.geometry.coordinates) {
                if (feat.geometry.type === "Polygon") {
                    holes.push(feat.geometry.coordinates[0]);
                } else if (feat.geometry.type === "MultiPolygon") {
                    feat.geometry.coordinates.forEach(function(poly) {
                        holes.push(poly[0]);
                    });
                }
            }
        });

        var maskingGeoJSON = {
            "type": "FeatureCollection",
            "features": [{
                "type": "Feature",
                "geometry": {
                    "type": "Polygon",
                    "coordinates": [outerRing].concat(holes)
                }
            }]
        };

        map.createPane('pane_Masking');
        map.getPane('pane_Masking').style.zIndex = 400; // Ditaruh paling dasar sebelum garis desa/RT

        layer_Masking = L.geoJson(maskingGeoJSON, {
            pane: 'pane_Masking',
            interactive: false,
            style: {
                fillColor: '#ffffff', // Warna putih bersih
                fillOpacity: 0.55,    // Opacity 55% menutupi seluruh daerah DI LUAR Dusun Krajan
                stroke: false,
            }
        }).addTo(map);
    }
} catch (e) {
    console.error("Gagal membuat layer Masking:", e);
}

// LAYER 1: BATAS DESA KRAJAN (TETAP TAMPIL)
function pop_BatasDesaKrajanOpacity0_1(feature, layer) {
    var popupContent = '<table><tr><td colspan="2">' + (feature.properties['id'] !== null ? autolinker.link(String(feature.properties['id']).toLocaleString()) : '') + '</td></tr></table>';
    var content = removeEmptyRowsFromPopupContent(popupContent, feature);
    layer.on('popupopen', function(e) { addClassToPopupIfMedia(content, e.popup); });
    layer.bindPopup(content, { maxHeight: 400 });
}

function style_BatasDesaKrajanOpacity0_1_0() {
    return {
        pane: 'pane_BatasDesaKrajanOpacity0_1',
        opacity: 1, color: 'rgba(80,117,66,1.0)', weight: 4.0, fill: true, fillOpacity: 1, fillColor: 'rgba(249,209,217,0.0)', interactive: true,
    }
}
map.createPane('pane_BatasDesaKrajanOpacity0_1');
map.getPane('pane_BatasDesaKrajanOpacity0_1').style.zIndex = 401;
var layer_BatasDesaKrajanOpacity0_1 = new L.geoJson(json_BatasDesaKrajanOpacity0_1, {
    interactive: true,
    dataVar: 'json_BatasDesaKrajanOpacity0_1',
    layerName: 'layer_BatasDesaKrajanOpacity0_1',
    pane: 'pane_BatasDesaKrajanOpacity0_1',
    onEachFeature: pop_BatasDesaKrajanOpacity0_1,
    style: style_BatasDesaKrajanOpacity0_1_0,
}).addTo(map);
bounds_group.addLayer(layer_BatasDesaKrajanOpacity0_1);

// LAYER 2: BATAS RT
function pop_BatasRT_2(feature, layer) {
    var popupContent = '<table><tr><td colspan="2">' + (feature.properties['id'] !== null ? autolinker.link(String(feature.properties['id']).toLocaleString()) : '') + '</td></tr></table>';
    var content = removeEmptyRowsFromPopupContent(popupContent, feature);
    layer.on('popupopen', function(e) { addClassToPopupIfMedia(content, e.popup); });
    layer.bindPopup(content, { maxHeight: 400 });
}

function style_BatasRT_2_0(feature) {
    switch(String(feature.properties['id'])) {
        case '1': return { pane: 'pane_BatasRT_2', opacity: 0.7, color: 'rgba(80,117,66,1.0)', weight: 2.5, fill: true, fillOpacity: 0.3, fillColor: 'rgba(80,117,66,1.0)', interactive: true };
        case '2': return { pane: 'pane_BatasRT_2', opacity: 0.7, color: 'rgba(249,209,217,1.0)', weight: 2.5, fill: true, fillOpacity: 0.3, fillColor: 'rgba(249,209,217,1.0)', interactive: true };
        case '3': return { pane: 'pane_BatasRT_2', opacity: 0.7, color: 'rgba(131,143,88,1.0)', weight: 2.5, fill: true, fillOpacity: 0.3, fillColor: 'rgba(131,143,88,1.0)', interactive: true };
        case '4': return { pane: 'pane_BatasRT_2', opacity: 0.7, color: 'rgba(190,140,150,1.0)', weight: 2.5, fill: true, fillOpacity: 0.3, fillColor: 'rgba(190,140,150,1.0)', interactive: true };
    }
}
map.createPane('pane_BatasRT_2');
map.getPane('pane_BatasRT_2').style.zIndex = 402;
var layer_BatasRT_2 = new L.geoJson(json_BatasRT_2, {
    interactive: true,
    dataVar: 'json_BatasRT_2',
    layerName: 'layer_BatasRT_2',
    pane: 'pane_BatasRT_2',
    onEachFeature: pop_BatasRT_2,
    style: style_BatasRT_2_0,
});
bounds_group.addLayer(layer_BatasRT_2);
map.addLayer(layer_BatasRT_2);

// LAYER 3: LOKASI
function pop_Lokasi_3(feature, layer) {
    var namaLokasi = feature.properties['Lokasi'] ? feature.properties['Lokasi'] : '';
    var kategori = feature.properties['Kategori'] ? feature.properties['Kategori'] : '';
    var keterangan = feature.properties['keterangan'] ? feature.properties['keterangan'] : '';
    var fotoPath = feature.properties['foto'] ? feature.properties['foto'] : '';
    
    var coords = feature.geometry.coordinates;
    var destLng = coords[0];
    var destLat = coords[1];

    var popupContent = '<div style="width: 220px; font-family: system-ui, -apple-system, sans-serif;">';
    
    if (namaLokasi) {
        popupContent += '<h4 style="margin: 0 0 8px 0; font-size: 15px; color: #2b3823; font-weight: 700; line-height: 1.3;">' + namaLokasi + '</h4>';
    }

    if (fotoPath) {
        popupContent += '<img src="' + fotoPath + '" style="width: 100%; height: 130px; border-radius: 10px; margin-bottom: 8px; object-fit: cover; display: block; box-shadow: 0 2px 6px rgba(0,0,0,0.15);" onerror="this.style.display=\'none\';" />';
    }

    popupContent += '<div style="font-size: 12px; color: #334155; line-height: 1.5;">';
    if (kategori) {
        popupContent += '<div><strong>Kategori:</strong> ' + kategori + '</div>';
    }
    if (keterangan) {
        popupContent += '<div><strong>Keterangan:</strong> ' + keterangan + '</div>';
    }
    popupContent += '</div>';

    popupContent += '<button onclick="calculateInAppRoute(' + destLat + ',' + destLng + ')" class="btn-route">' +
                    '<i class="fas fa-route"></i> Petunjuk Rute' +
                    '</button>';

    popupContent += '</div>';

    layer.bindPopup(popupContent, { maxHeight: 400 });
}

function style_Lokasi_3_1(feature) {
    var kat = String(feature.properties['Kategori']);
    var svgPath = 'markers/Makam.svg';

    switch(kat) {
        case 'Rumah':
        case 'Rumah Kepala Dusun':
        case 'Rumah Ketua RT 01':
        case 'Rumah Ketua RT 02':
        case 'Rumah Ketua RT 03':
        case 'Rumah Ketua RT 04':
        case 'Rumah Ketua RW':
            svgPath = 'markers/Rumah.svg';
            break;
        case 'Sarana Ibadah':
        case 'Masjid Al-Huda':
        case 'Masjid Manii Muhammad Baryamii':
        case 'Mushola':
            svgPath = 'markers/Masjid.svg';
            break;
        case 'Sarana Pemerintahan':
        case 'Kantor Desa Jamuskauman':
        case 'Tempat Evakuasi Akhir':
            svgPath = 'markers/Kantor.svg';
            break;
        case 'Sarana Pendidikan':
        case 'SD Negeri Jamus 1':
        case 'TK Pertiwi Jamus':
            svgPath = 'markers/Sekolah.svg';
            break;
        case 'Sendang':
            svgPath = 'markers/Sendang.svg';
            break;
        case 'SPBU':
        case 'Pertamina Dex':
            svgPath = 'markers/SPBU.svg';
            break;
        case 'Makam':
            svgPath = 'markers/Makam.svg';
            break;
    }

    return {
        pane: 'pane_Lokasi_3',
        rotationAngle: 0.0,
        rotationOrigin: 'center center',
        icon: L.icon({
            iconUrl: svgPath,
            iconSize: [30.4, 30.4]
        }),
        interactive: true,
    }
}

map.createPane('pane_Lokasi_3');
map.getPane('pane_Lokasi_3').style.zIndex = 403;

var layer_Lokasi_3 = new L.geoJson.multiStyle(json_Lokasi_3, {
    interactive: true,
    dataVar: 'json_Lokasi_3',
    layerName: 'layer_Lokasi_3',
    pane: 'pane_Lokasi_3',
    onEachFeature: pop_Lokasi_3,
    pointToLayers: [
        function (feature, latlng) { return L.marker(latlng, style_Lokasi_3_1(feature)); }
    ]
});
bounds_group.addLayer(layer_Lokasi_3);
map.addLayer(layer_Lokasi_3);

function toggleLayer(layerKey, isChecked) {
    if (layerKey === 'osm') {
        if (isChecked) {
            map.addLayer(layer_OSM);
            document.getElementById('toggle-satelit').checked = false;
            map.removeLayer(layer_EsriSatelit);
        } else {
            map.removeLayer(layer_OSM);
        }
    } 
    else if (layerKey === 'satelit') {
        if (isChecked) {
            map.addLayer(layer_EsriSatelit);
            document.getElementById('toggle-osm').checked = false;
            map.removeLayer(layer_OSM);
        } else {
            map.removeLayer(layer_EsriSatelit);
        }
    } 
    else if (layerKey === 'masking') {
        if (layer_Masking) {
            isChecked ? map.addLayer(layer_Masking) : map.removeLayer(layer_Masking);
        }
    }
    else if (layerKey === 'lokasi') {
        isChecked ? map.addLayer(layer_Lokasi_3) : map.removeLayer(layer_Lokasi_3);
    } 
    else if (layerKey === 'rt') {
        isChecked ? map.addLayer(layer_BatasRT_2) : map.removeLayer(layer_BatasRT_2);
    }
}

setTimeout(function() {
    map.invalidateSize();
}, 200);

window.addEventListener('resize', function() {
    map.invalidateSize();
});

// ==========================================================
// KONTROL LEGENDA (POJOK KANAN BAWAH)
// ==========================================================
var legend = L.control({ position: 'bottomright' });

legend.onAdd = function (map) {
    var div = L.DomUtil.create('div', 'info legend');
    
    // Mencegah klik di legenda menembus ke peta
    L.DomEvent.disableClickPropagation(div);
    L.DomEvent.on(div, 'mousewheel', L.DomEvent.stopPropagation);

    var html = `
        <h4 onclick="this.parentElement.classList.toggle('minimized')" title="Klik untuk melipat/membuka legenda">
            <span><i class="fas fa-list-ul" style="margin-right:6px;"></i> Legenda</span>
            <i class="fas fa-chevron-down" style="font-size:11px; margin-left:8px;"></i>
        </h4>
        <div class="legend-content">
            <!-- Batas Wilayah -->
            <div class="legend-item">
                <div class="legend-line" style="background: rgba(80,117,66,1.0); border: 1px solid #2f4726; height: 5px;"></div>
                <span>Batas Dusun Krajan</span>
            </div>
            <div class="legend-item" style="margin-bottom: 10px;">
                <div class="legend-line" style="background: rgba(249,209,217,1.0); border: 1px dashed #be8c96; height: 4px;"></div>
                <span>Batas RT</span>
            </div>
            
            <!-- Fasilitas & Lokasi -->
            <div class="legend-item">
                <div class="legend-icon"><img src="markers/Rumah.svg" alt="Rumah"></div>
                <span>Rumah Perangkat Desa</span>
            </div>
            <div class="legend-item">
                <div class="legend-icon"><img src="markers/Masjid.svg" alt="Masjid"></div>
                <span>Sarana Ibadah</span>
            </div>
            <div class="legend-item">
                <div class="legend-icon"><img src="markers/Sekolah.svg" alt="Sekolah"></div>
                <span>Sarana Pendidikan</span>
            </div>
            <div class="legend-item">
                <div class="legend-icon"><img src="markers/Kantor.svg" alt="Kantor"></div>
                <span>Sarana Pemerintahan</span>
            </div>
            <div class="legend-item">
                <div class="legend-icon"><img src="markers/SPBU.svg" alt="SPBU"></div>
                <span>SPBU / Pertashop</span>
            </div>
            <div class="legend-item">
                <div class="legend-icon"><img src="markers/Sendang.svg" alt="Sendang"></div>
                <span>Sendang</span>
            </div>
            <div class="legend-item">
                <div class="legend-icon"><img src="markers/Makam.svg" alt="Makam"></div>
                <span>Pemakaman</span>
            </div>
        </div>
    `;
    
    div.innerHTML = html;
    return div;
};

legend.addTo(map);