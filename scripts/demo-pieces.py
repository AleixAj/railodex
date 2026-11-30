"""
Builds src/app/(app)/demo/pieces.json: every example piece, its Wikimedia Commons photo
(author and licence fetched from Commons) and the crop used by scripts/demo-photos.py.

    python scripts/demo-pieces.py && npx prettier --write "src/app/(app)/demo/pieces.json"

Run it from the repository root.
"""

import json, re, time, urllib.parse, urllib.request

UA = {"User-Agent": "RailodexDemo/1.0 (https://github.com/AleixAj/railodex)"}


def meta(title):
    q = urllib.parse.urlencode({"action": "query", "format": "json", "titles": title, "prop": "imageinfo",
                                "iiprop": "extmetadata|url", "iiextmetadatafilter": "LicenseShortName|Artist"})
    d = json.load(urllib.request.urlopen(urllib.request.Request("https://commons.wikimedia.org/w/api.php?" + q, headers=UA)))
    ii = next(iter(d["query"]["pages"].values()))["imageinfo"][0]
    m = ii["extmetadata"]
    a = re.sub(r"<[^>]+>", "", m.get("Artist", {}).get("value", ""))
    a = re.sub(r"\s+", " ", a).strip()
    a = {"Eva K. / Eva K.": "Eva K."}.get(a, a)
    if a.startswith("No machine-readable author"):
        a = "autor sin indicar"
    time.sleep(1)
    return {"file": title, "author": a, "license": m["LicenseShortName"]["value"], "page": ii["descriptionurl"]}


P = []


def add(slug, title, crop, item, extra=None):
    photo = {**meta(title), "crop": crop}
    if extra:
        photo["extra"] = [{**meta(t), "crop": c} for t, c in extra]
    P.append({"slug": slug, "photo": photo, "item": item})


def base(**k):
    return {"traction": None, "system": None, "dcc_address": "", "status": "coleccion", **k}


add("renfe-333", "File:Bf Sevilla S.J., 333 077.jpg", [0.45, 0.62, 0.85], base(
    kind="locomotora", traction="diesel", system="analogico", name="RENFE 333.083", manufacturer="Electrotren",
    catalog_ref="2001", scale="H0", epoch="IV", railway="RENFE", road_number="333.083-4", condition="usado",
    purchase_price="95", estimated_value="120", purchase_date="2020-10-17", location="Salón › Vitrina 1 › Estante 2",
    tags="Clásico", details={"wheelArrangement": "Co'Co'", "transmission": "electrica", "current": "dc",
                             "digitalReady": False, "directionalLights": True, "livery": "Gris y amarillo",
                             "lengthMm": 238, "origin": "feria", "seller": "Bolsa de Alcalá", "hasBox": True}),
    extra=[("File:Ord Talgo con 333 a madrid en Lerma.jpg", [0.45, 0.62, 0.9])])
add("renfe-141f", "File:Hugh llewelyn 141F-2413 (5373848550).jpg", [0.55, 0.55, 0.95], base(
    kind="locomotora", traction="vapor", system="digital", name="RENFE 141F-2332 «Mikado»", manufacturer="Electrotren",
    catalog_ref="E4155S", scale="H0", epoch="III", railway="RENFE", road_number="141F-2332", dcc_address="2332",
    condition="como_nuevo", purchase_price="410", estimated_value="440", purchase_date="2023-05-13",
    location="Salón › Vitrina 1 › Estante 1", tags="Vapor, Favorita",
    details={"wheelArrangement": "1'D1'", "tender": True, "protocol": "Motorola", "decoderOrigin": "fabrica",
             "decoder": "Motorola, 21MTC",
             "livery": "Negro", "lengthMm": 265, "ean": "8425420241550", "coupler": "NEM 362", "origin": "tienda",
             "hasBox": True, "hasInstructions": True}),
    extra=[("File:RENFE 141F-2295 FOTO 11.jpg", [0.5, 0.5, 1.0])])
add("renfe-269", "File:Renfe clase 269.jpg", [0.62, 0.52, 0.85], base(
    kind="locomotora", traction="electrica", system="analogico", name="RENFE 269.604", manufacturer="Electrotren",
    catalog_ref="E2698", scale="H0", epoch="V", railway="RENFE", road_number="269.604", condition="nuevo",
    purchase_price="195", estimated_value="213.40", purchase_date="2024-02-10", location="Salón › Vitrina 1 › Estante 2",
    tags="Eléctrica", details={"wheelArrangement": "B'B'", "pantographs": 2, "current": "dc", "digitalReady": True,
                               "interface": "21MTC", "directionalLights": True,
                               "livery": "Blanco y gris con franja azul", "lengthMm": 199, "ean": "8425420026980",
                               "origin": "tienda", "hasBox": True, "hasInstructions": True}))
add("renfe-319", "File:RENFE 319-201 TCR Villaverde.jpg", [0.55, 0.55, 0.95], base(
    kind="locomotora", traction="diesel", system="analogico", name="RENFE 319.319", manufacturer="Roco",
    catalog_ref="73693", scale="H0", epoch="V", railway="RENFE", road_number="319-319-0", condition="como_nuevo",
    purchase_price="185", estimated_value="200", purchase_date="2026-03-21", location="Estudio › Armario › Caja 3",
    tags="Mercancías", details={"wheelArrangement": "Co'Co'", "transmission": "electrica", "current": "dc",
                                "digitalReady": True, "directionalLights": True, "livery": "Gris y amarillo",
                                "origin": "online", "hasBox": True, "hasInstructions": True}),
    extra=[("File:Renfe 319.407 (50108803138).jpg", [0.45, 0.65, 0.8])])
add("db-br103", "File:103 224+TEE DDM.jpg", [0.5, 0.6, 0.8], base(
    kind="locomotora", traction="electrica", system="digital", name="DB BR 103.1 «TEE»", manufacturer="Märklin",
    catalog_ref="37577", scale="H0", epoch="IV", railway="DB", road_number="", dcc_address="103",
    condition="como_nuevo", purchase_price="320", estimated_value="360", purchase_date="2023-12-02",
    location="Salón › Vitrina 2", tags="TEE, Sonido, Favorita",
    details={"wheelArrangement": "Co'Co'", "pantographs": 2, "protocol": "mfx", "decoderOrigin": "fabrica", "decoder": "Märklin mfx",
             "sound": True, "livery": "Rojo carmín y beige (TEE simplificado)", "lengthMm": 219,
             "origin": "segunda_mano", "hasBox": True, "hasInstructions": True,
             # Order and meaning from the model's manual (Controllable Functions table).
             "functions": [{"key": "F0", "label": "Luces de cabeza"}, {"key": "F1", "label": "Luz de sala de máquinas"},
                           {"key": "F2", "label": "Sonido de marcha"}, {"key": "F3", "label": "Silbato"},
                           {"key": "F4", "label": "Inercia de arranque y frenado, desactivar"},
                           {"key": "F5", "label": "Chirrido de frenos, desactivar"},
                           {"key": "F6", "label": "Luces de la cabina 2, apagar"},
                           {"key": "F7", "label": "Silbato del jefe de tren"},
                           {"key": "F8", "label": "Luces de la cabina 1, apagar"},
                           {"key": "F9", "label": "Anuncios de estación"}, {"key": "F10", "label": "Compresor"},
                           {"key": "F11", "label": "Aire comprimido"}, {"key": "F12", "label": "Marcha de maniobras"},
                           {"key": "F13", "label": "Luz de la cabina 1"}, {"key": "F14", "label": "Luz de la cabina 2"}]}),
    extra=[("File:TEE Rheingold in Öhringen 02.JPG", [0.55, 0.6, 0.9])])
add("db-br01", "File:01118 Koenigstein.jpg", [0.48, 0.55, 0.9], base(
    kind="locomotora", traction="vapor", system="digital", name="01 118 «Historische Eisenbahn Frankfurt»",
    manufacturer="Minitrix", catalog_ref="16011", scale="N", epoch="VI", railway="Privada", road_number="01 118",
    dcc_address="118", condition="usado", purchase_price="260", estimated_value="290", purchase_date="2021-06-15",
    location="Estudio › Estantería", tags="Vapor, Sonido",
    details={"wheelArrangement": "2'C1'", "tender": True, "protocol": "Multiprotocolo", "decoderOrigin": "fabrica",
             "decoder": "Minitrix DCC/SX",
             "sound": True, "livery": "Negro y rojo", "lengthMm": 150, "origin": "segunda_mano", "hasBox": True}))
add("ferrobus-591", "File:Ferrobús 591-441 en la estación de Madrid-Atocha, en septiembre de 1979.jpg",
    [0.72, 0.55, 0.58], base(
        kind="automotor", traction="diesel", system="analogico", name="Ferrobús RENFE 591", manufacturer="Electrotren",
        catalog_ref="3617", scale="H0", epoch="IV", railway="RENFE", road_number="", condition="usado", status="prestada",
        purchase_price="70", estimated_value="95", purchase_date="2018-09-30", location="Estudio › Estantería",
        tags="Clásico", details={"transmission": "mecanica", "units": 2, "current": "dc", "digitalReady": False,
                                 "directionalLights": True, "livery": "Plateado", "origin": "herencia",
                                 "hasBox": False}))
add("talgo-catalan", "File:Bf Granada, Talgo-III-Endwagen TG1-26.jpg", [0.42, 0.58, 0.7], base(
    kind="coche", name="Talgo III RD «Catalán Talgo» (8 coches)", manufacturer="Ibertren", catalog_ref="2180",
    scale="H0", epoch="IV", railway="RENFE", road_number="", condition="usado", purchase_price="150",
    estimated_value="180", purchase_date="2025-11-18", location="Salón › Vitrina 1 › Estante 3", tags="Talgo, TEE",
    details={"wagonSubtype": "Primera", "closeCoupling": True, "livery": "Plata y rojo", "origin": "online",
             "hasBox": True}),
    extra=[("File:Talgo III- Interior coche cafetería.jpg", [0.5, 0.55, 1.0])])
add("ciwl-wl-y", "File:Voiture-lits n°3434.jpg", [0.5, 0.55, 0.95], base(
    kind="coche", name="CIWL coche cama WL Y", manufacturer="LS Models", catalog_ref="49161", scale="H0",
    epoch="II", railway="Otra", road_number="", condition="nuevo", purchase_price="135", estimated_value="140",
    purchase_date="2026-02-07", location="Salón › Vitrina 2", tags="Coche cama, Iluminado",
    details={"wagonSubtype": "Coche cama", "interiorLighting": True, "livery": "Azul (librea original)",
             "origin": "online", "hasBox": True}))
add("vagon-j", "File:S01 741 Cerbère, Renfe-G-Wagen.jpg", [0.5, 0.5, 0.85], base(
    kind="vagon", name="Vagón cerrado J RENFE", manufacturer="Electrotren", catalog_ref="12001K", scale="H0",
    epoch="III", railway="RENFE", road_number="", condition="usado", purchase_price="30", estimated_value="30",
    purchase_date="2022-10-08", location="Estudio › Armario › Caja 1", tags="Mercancías",
    details={"wagonSubtype": "Cerrado", "livery": "Marrón óxido", "origin": "segunda_mano", "hasBox": True}))
add("vagon-eaos", "File:DB AG Eaos-x 051.jpg", [0.5, 0.6, 0.9], base(
    kind="vagon", name="Bordes altos Eaos DB AG", manufacturer="Roco", catalog_ref="75862", scale="H0", epoch="V",
    railway="DB AG", road_number="", condition="nuevo", purchase_price="36", estimated_value="39.90",
    purchase_date="2026-01-20", location="Estudio › Armario › Caja 1", tags="Mercancías, Envejecido",
    details={"wagonSubtype": "Bordes altos", "livery": "Marrón con marcas de reparación", "lengthMm": 161,
             "origin": "online", "hasBox": True}))
add("vagon-sgnss", "File:Hupac Sgnss 33 85 457 6 094-8 CH-HUPAC Muttenz 270817.jpg", [0.5, 0.6, 0.75], base(
    kind="vagon", name="Portacontenedores Sgnss HUPAC", manufacturer="Piko", catalog_ref="54682", scale="H0",
    epoch="VI", railway="Privada", road_number="", condition="nuevo", purchase_price="49", estimated_value="54.99",
    purchase_date="2026-04-11", location="Estudio › Armario › Caja 2", tags="Mercancías, Contenedores",
    details={"wagonSubtype": "Portacontenedores", "livery": "Gris claro", "lengthMm": 230,
             "ean": "4015615546825", "origin": "tienda", "hasBox": True}))
add("vagon-interfrigo",
    "File:HUA-170918-Afbeelding van de Italiaanse koelwagen 11 83 083 3 551-2 (type Ibbces) van Interfrigo.jpg",
    [0.5, 0.55, 0.95], base(
        kind="vagon", name="Frigorífico Interfrigo FS", manufacturer="Trix", catalog_ref="24048", scale="H0",
        epoch="IV", railway="FS", road_number="", condition="como_nuevo", purchase_price="32",
        estimated_value="35", purchase_date="2024-09-14", location="Estudio › Armario › Caja 2", tags="Mercancías",
        details={"wagonSubtype": "Frigorífico", "livery": "Blanco Interfrigo", "lengthMm": 162, "origin": "feria",
                 "hasBox": True}))
add("vagon-cisterna", "File:J40 009 Bf Heiligenstadt Ost, VTG-Kesselwagen.jpg", [0.5, 0.52, 0.95], base(
    kind="vagon", name="Cisterna VTG DB", manufacturer="Roco", catalog_ref="76618", scale="H0", epoch="IV",
    railway="DB", road_number="", condition="nuevo", purchase_price="30", estimated_value="32",
    purchase_date="2026-01-20", location="Estudio › Armario › Caja 1", tags="Mercancías",
    details={"wagonSubtype": "Cisterna", "livery": "Gris plata VTG", "origin": "online", "hasBox": True}))
add("db-br218-z", "File:218 446-3 DB Regio Munich Hbf 03.05.15 (17361396902).jpg", [0.4, 0.55, 0.85], base(
    kind="locomotora", traction="diesel", system="analogico", name="DB AG 218 446-3", manufacturer="Märklin",
    catalog_ref="88808", scale="Z", epoch="VI", railway="DB AG", road_number="218 446-3", condition="nuevo",
    purchase_price="189", estimated_value="199", purchase_date="2025-12-13", location="Salón › Vitrina 2",
    tags="Miniclub, Diésel",
    details={"wheelArrangement": "B'B'", "transmission": "hidraulica", "current": "dc", "directionalLights": True,
             "livery": "Azul océano y marfil", "lengthMm": 75, "origin": "tienda", "hasBox": True,
             "hasInstructions": True}))
add("renfe-269-n", "File:Bf Madrid Atocha, 269 263.jpg", [0.66, 0.55, 0.72], base(
    kind="locomotora", traction="electrica", system="analogico", name="RENFE 269.400 «Talgo 200»", manufacturer="Arnold",
    catalog_ref="HN2592", scale="N", epoch="V", railway="RENFE", road_number="", condition="nuevo", status="preventa",
    purchase_price="246.29", estimated_value="246.29", purchase_date="2026-10-03", location="", tags="Talgo, Eléctrica",
    details={"wheelArrangement": "B'B'", "pantographs": 2, "current": "dc", "digitalReady": True, "interface": "Next18",
             "directionalLights": True, "livery": "Talgo 200, con franjas amarillas", "lengthMm": 108, "ean": "5063129008758",
             "origin": "tienda"}))

add("cs2", "File:Maerklin cs2.JPG", [0.5, 0.5, 0.82], base(
    kind="accesorio", name="Central Station 2", manufacturer="Märklin", catalog_ref="60215", scale="H0",
    epoch="", railway="", road_number="", condition="usado", purchase_price="300", estimated_value="350",
    purchase_date="2019-03-09", location="Estudio › Mesa de control", tags="Digital",
    details={"origin": "segunda_mano", "hasBox": True, "hasInstructions": True}))
add("ms2", "File:MärklinMobileStation2.JPG", [0.45, 0.52, 0.9], base(
    kind="accesorio", name="Mobile Station 2", manufacturer="Märklin", catalog_ref="60657", scale="H0",
    epoch="", railway="", road_number="", condition="como_nuevo", purchase_price="", estimated_value="75",
    purchase_date="2017-12-24", location="Estudio › Mesa de control", tags="Digital",
    details={"origin": "regalo", "hasBox": True}))
add("c-gleis", "File:Verschiedene gerade Märklin Böschungbettungs-Geleise der Spur H0 (C-Gleise) 188,3 mm lang.jpg",
    [0.5, 0.5, 1.0], base(
        kind="accesorio", name="Vía recta C 188,3 mm (10 uds.)", manufacturer="Märklin", catalog_ref="24188",
        scale="H0", epoch="", railway="", road_number="", condition="nuevo", purchase_price="36",
        estimated_value="38.90", purchase_date="2024-02-10", location="Estudio › Armario › Caja 4", tags="Vía",
        details={"lengthMm": 188, "origin": "tienda", "hasBox": True}))
add("faller-muhle", "File:Faller Mäulesmühle BW 2.jpg", [0.43, 0.55, 0.9], base(
    kind="accesorio", name="Casa de entramado «Mäulesmühle»", manufacturer="Faller", catalog_ref="130419",
    scale="H0", epoch="", railway="", road_number="", condition="como_nuevo", purchase_price="42",
    estimated_value="49.90", purchase_date="2025-04-26", location="Salón › Maqueta", tags="Edificio, Montado",
    details={"origin": "feria", "hasBox": True, "hasInstructions": True}))

add("renfe-7700", "File:RENFE 277-002 Pla de Vilanoveta.jpg", [0.3, 0.55, 0.85], base(
    kind="locomotora", traction="electrica", system="analogico", name="RENFE 7700 «Inglesa»", manufacturer="Electrotren",
    catalog_ref="HE2040", scale="H0", epoch="III", railway="RENFE", road_number="", condition="como_nuevo",
    status="vendida", purchase_price="190", estimated_value="210", purchase_date="2022-04-23",
    location="", tags="Eléctrica, Vendida",
    details={"wheelArrangement": "Co'Co'", "pantographs": 2, "current": "dc", "livery": "Verde con bigotes amarillos",
             "origin": "tienda", "hasBox": True, "hasInstructions": True}),
    extra=[("File:Locomotora 7702 en Delicias.jpg", [0.5, 0.5, 1.0])])

for p in P:
    ph = p["photo"]
    what = "Foto" if p["item"]["kind"] == "accesorio" else "Foto del tren real"
    credits = "; ".join(f"{x['author']} ({x['license']})" for x in [ph, *ph.get("extra", [])])
    p["item"]["notes"] = f"{what}: {credits}, Wikimedia Commons."
    if p["item"]["status"] == "preventa":
        p["item"]["notes"] = "Pagada en la tienda; el fabricante aún no la ha servido. " + p["item"]["notes"]
    if p["item"]["status"] == "vendida":
        p["item"]["notes"] = "Vendida en la bolsa de Alcalá en marzo de 2026 por 210 €. " + p["item"]["notes"]
    print(p["slug"], "|", ph["author"], "|", ph["license"])
with open("src/app/(app)/demo/pieces.json", "w", encoding="utf-8", newline="\n") as f:
    f.write(json.dumps(P, ensure_ascii=False, indent=2) + "\n")
