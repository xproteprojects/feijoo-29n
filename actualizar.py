"""Actualiza sitio/datos.json con los titulares de los periódicos, usando solo reglas fijas.

No usa inteligencia artificial, claves ni programas de terceros: basta con Python.
Si algo falla, termina con error y deja datos.json como estaba.
"""
import html
import json
import math
import os
import re
import sys
import unicodedata
import urllib.request
import xml.etree.ElementTree as ET
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo

DATOS = Path(os.environ.get("DATOS", Path(__file__).parent / "sitio" / "datos.json"))
MADRID = ZoneInfo("Europe/Madrid")
MESES = "ene feb mar abr may jun jul ago sep oct nov dic".split()

# medio, posición (0 izquierda … 4 derecha), línea editorial, dominio de sus enlaces, canal RSS
MEDIOS = [
    ("EL PAÍS", 1, "Centro-izquierda", "elpais.com", "https://feeds.elpais.com/mrss-s/pages/ep/site/elpais.com/section/espana/portada"),
    ("elDiario.es", 0, "Izquierda", "eldiario.es", "https://www.eldiario.es/rss/politica/"),
    ("infoLibre", 0, "Izquierda", "infolibre.es", "https://www.infolibre.es/rss/politica/"),
    ("El HuffPost", 1, "Centro-izquierda", "huffingtonpost.es", "https://www.huffingtonpost.es/feeds/index.xml"),
    ("LaSexta", 1, "Centro-izquierda", "lasexta.com", "https://www.lasexta.com/rss/351410.xml"),
    ("Europa Press", 2, "Agencia", "europapress.es", "https://www.europapress.es/rss/rss.aspx?ch=00066"),
    ("La Vanguardia", 2, "Centro", "lavanguardia.com", "https://www.lavanguardia.com/rss/politica.xml"),
    ("20 Minutos", 2, "Centro", "20minutos.es", "https://www.20minutos.es/rss/nacional/"),
    ("El Mundo", 3, "Centro-derecha", "elmundo.es", "https://e00-elmundo.uecdn.es/elmundo/rss/espana.xml"),
    ("El Español", 3, "Centro-derecha", "elespanol.com", "https://www.elespanol.com/rss/espana/"),
    ("El Confidencial", 3, "Centro-derecha", "elconfidencial.com", "https://rss.elconfidencial.com/espana/"),
    ("ABC", 4, "Derecha", "abc.es", "https://www.abc.es/rss/2.0/espana/"),
    ("El Debate", 4, "Derecha", "eldebate.com", "https://www.eldebate.com/rss/espana.xml"),
    ("Libertad Digital", 4, "Derecha", "libertaddigital.com", "https://feeds2.feedburner.com/libertaddigital/nacional"),
]# Una noticia entra si su titular habla claramente del tema…
TEMA = re.compile(r"feij[oó]o|investidura|investir|ronda de consultas|traspaso de poderes|\bPP y (?:de )?Vox\b|\bVox y (?:el )?PP\b", re.I)
# …y no es una retransmisión, que cambia de tema a lo largo del día
DIRECTO = re.compile(r"en directo|última hora", re.I)
# …o si nombra a uno de los protagonistas y es la entradilla la que habla de la investidura
CERCA = re.compile(r"\bPP\b|populares|\bvox\b|abascal|\brey\b|felipe vi|\bUPN\b|\bPNV\b|\bjunts\b|\bERC\b|bildu|comprom[ií]s|coalici[oó]n canaria|\bBNG\b|\bPSOE\b|frente amplio", re.I)
NUCLEO = re.compile(r"investidura|investir|ronda de consultas|traspaso de poderes|gobierno de feij", re.I)
MAX_NUEVAS = 15  # por actualización
MAX_POR_MEDIO = 3


# ---------- Lectura de los canales ----------
def limpio(texto):
    texto = html.unescape(html.unescape(texto or ""))
    texto = re.sub(r"<!\[CDATA\[|\]\]>", "", texto)
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", texto)).strip()


def fecha(texto):
    texto = (texto or "").strip()
    for leer in (parsedate_to_datetime, datetime.fromisoformat):
        try:
            d = leer(texto)
            return d if d.tzinfo else d.replace(tzinfo=timezone.utc)
        except (TypeError, ValueError, IndexError):
            pass
    return None


def leer_canal(medio):
    nombre, _, _, dominio, url = medio
    pet = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (compatible; lector-rss)"})
    with urllib.request.urlopen(pet, timeout=20) as r:
        crudo = r.read(5_000_000)
    if b"<!ENTITY" in crudo:
        raise ValueError("canal con entidades propias")
    salida = []
    for el in ET.fromstring(crudo).iter():
        if el.tag.split("}")[-1] not in ("item", "entry"):
            continue
        campos = {}
        for hijo in el:
            clave = hijo.tag.split("}")[-1]
            valor = hijo.text or (hijo.get("href") if clave == "link" else "")
            if valor and clave not in campos:
                campos[clave] = valor.strip()
        enlace = campos.get("link", "").split("?utm_")[0]
        partes = urlsplit(enlace)
        host = partes.hostname or ""
        cuando = fecha(campos.get("pubDate") or campos.get("published") or campos.get("updated") or campos.get("date"))
        titulo = limpio(campos.get("title"))[:220]
        if partes.scheme != "https" or not (host == dominio or host.endswith("." + dominio)) or not titulo or not cuando:
            continue
        salida.append({"t": titulo, "u": enlace, "m": nombre, "ts": cuando,
                       "desc": limpio(campos.get("description") or campos.get("summary"))[:220]})
    return salida


def leer_todos():
    noticias, vivos = [], set()
    with ThreadPoolExecutor(len(MEDIOS)) as grupo:  # todos a la vez, uno por medio
        pedidos = [(m, grupo.submit(leer_canal, m)) for m in MEDIOS]
    for medio, pedido in pedidos:
        try:
            lista = pedido.result()
        except Exception as e:  # un canal caído no debe parar a los demás
            print(f"  aviso: {medio[0]} no responde ({type(e).__name__})")
            continue
        print(f"  {medio[0]}: {len(lista)}")
        if lista:
            vivos.add(medio[0])
        noticias += lista
    lados = [[m for m in MEDIOS if m[0] in vivos and f(m[1])] for f in (lambda p: p < 2, lambda p: p > 2)]
    if min(map(len, lados)) < 2:
        sys.exit("ERROR: faltan demasiados medios de un lado; no se publica una portada desequilibrada.")
    return noticias


def equilibrar(lista):
    """Reparte entre izquierda, derecha y centro; ningún lado supera al otro en más de 3."""
    pos = {m[0]: m[1] for m in MEDIOS}
    grupos = [[], [], []]
    for n in lista:
        p = pos[n["m"]]
        grupos[0 if p < 2 else 2 if p == 2 else 1].append(n)
    tope = min(len(grupos[0]), len(grupos[1])) + 3
    grupos[0], grupos[1] = grupos[0][:tope], grupos[1][:tope]
    salida = []
    while any(grupos) and len(salida) < MAX_NUEVAS:
        for g in grupos:
            if g and len(salida) < MAX_NUEVAS:
                salida.append(g.pop(0))
    return salida


# ---------- Agrupar los que cuentan lo mismo ----------
VACIAS = set("""a al ante asi aun aunque bajo cada como con contra cual cuando de del desde donde dos el ella en entre era es esta este esto
estos fue ha han hasta hay hoy la las le les lo los mas me mientras mi mucho muy nada ni no nos o otra otro para pero por porque que quien se ser si
sin sobre solo son su sus tambien tan tiene todo todos tras tres un una uno unos y ya yo sera tendra hace hacer dice pide afirma asegura avisa advierte
nuevo nueva primer primera ultimo ultima dia lunes martes miercoles jueves viernes sabado domingo directo hora espana avanza traslada comunica
anuncia enfatiza""".split())
IGUALES = [(r"\bfelipe vi\b|\bmonarca\b|\bzarzuela\b", "rey"), (r"\bcoalicion canaria\b", "cc"), (r"\bvicepresidenci\w+", "vicepresidencia"),
           (r"\binvest(?:ir|idura)\w*", "investidura"), (r"\bapoy\w+|\brespald\w+", "apoyo"), (r"\brechaz\w+", "rechazo"),
           (r"\b(?:cierr|termin|concluy|finaliz)\w+", "cierra")]
PARECIDO = 0.31


def sin_tildes(texto):
    return "".join(c for c in unicodedata.normalize("NFD", texto.lower()) if not unicodedata.combining(c))


def raices(titulo):
    t = sin_tildes(titulo)
    for patron, por in IGUALES:
        t = re.sub(patron, por, t)
    return {w[:6].rstrip("s") for w in re.findall(r"[a-z0-9]+", t) if len(w) > 1 and w not in VACIAS}


def momento(n):
    """Hora de la noticia; las antiguas solo guardan el día."""
    if n.get("ts"):
        return datetime.fromisoformat(n["ts"])
    m = re.match(r"(\d+) (\w{3})", n["d"])
    mes = MESES.index(m[2]) + 1
    return datetime(2026 if mes > 6 else 2027, mes, int(m[1]), 12, tzinfo=MADRID)


def agrupar(noticias):
    """Junta titulares con palabras poco comunes compartidas y menos de 36 horas de diferencia."""
    rs = [raices(n["t"]) for n in noticias]
    cuantas = Counter(r for x in rs for r in x)
    peso = {r: math.log((len(rs) + 1) / c) for r, c in cuantas.items()}
    total = [sum(peso[r] for r in x) or 1 for x in rs]
    ts = [momento(n) for n in noticias]

    def parecido(i, j):
        if abs(ts[i] - ts[j]) > timedelta(hours=36) or len(rs[i] & rs[j]) < 2:
            return 0
        return sum(peso[r] for r in rs[i] & rs[j]) / math.sqrt(total[i] * total[j])

    grupos = []
    for i in range(len(noticias)):
        # se compara con todo el grupo, no con un solo titular, para no encadenar temas distintos
        notas = [(sum(parecido(i, j) for j in g) / len(g), k) for k, g in enumerate(grupos)]
        nota, k = max(notas, default=(0, 0))
        if nota >= PARECIDO:
            grupos[k].append(i)
        else:
            grupos.append([i])
    return [[noticias[i] for i in g] for g in grupos]


def etiqueta(grupo):
    """Las palabras que más se repiten en el grupo: más neutral que usar el titular de un medio."""
    cuenta, forma, orden = Counter(), {}, {}
    for n in grupo:
        vistas = set()
        for k, w in enumerate(re.findall(r"\w+", n["t"])):
            r = next(iter(raices(w)), None)
            if r and r not in vistas:
                vistas.add(r)
                cuenta[r] += 1
                forma.setdefault(r, Counter())[w] += 1
                orden.setdefault(r, k)
    mejores = sorted(cuenta, key=lambda r: (-cuenta[r], orden[r]))
    # Feijóo sale en casi todos: solo se usa si no hay palabras suficientes
    mejores = [r for r in mejores if cuenta[r] >= 2 and r != "feijoo"][:4] or mejores[:3]
    texto = ""
    for w in (forma[r].most_common(1)[0][0] for r in sorted(mejores, key=orden.get)):
        previa = texto.split(" ")[-1]
        juntas = previa[:1].isupper() and w[:1].isupper() and any(f"{previa} {w}" in n["t"] for n in grupo)
        texto += (" " if juntas else ", ") * bool(texto) + w
    return texto[:1].upper() + texto[1:]


def etiquetar(noticias):
    usadas = set()
    grupos = agrupar(noticias)
    for g in grupos:
        e = etiqueta(g) if len({n["m"] for n in g}) > 1 else ""
        e = "" if e in usadas else e
        usadas.add(e)
        for n in g:
            n["e"] = e
    return grupos


# ---------- Portada ----------
# Comillas de cualquier tipo; el apóstrofo de «d'Esquerra» no cuenta
CITA = re.compile(r"[\"“”«»‘]|(?<!\w)'")


def elegir_portada(noticias, grupos):
    pos = {m[0]: m[1] for m in MEDIOS}
    ultima = max(momento(n) for n in noticias)
    reciente = lambda n: ultima - momento(n) <= timedelta(hours=24)

    def nota(g):
        ps = [pos[m] for m in {n["m"] for n in g if reciente(n)} if m in pos]
        return (len(ps) + ((max(ps) - min(ps)) / 2 if ps else 0), max(momento(n) for n in g))

    # En grande, una frase entrecomillada parecería opinión de la página: se busca un tema con algún titular sin citas
    sin_cita = [g for g in grupos if any(not CITA.search(n["t"]) for n in g)]
    tema = max(sin_cita or grupos, key=nota)
    # titular sin citas del medio más centrado; entre iguales, el más corto
    principal = min(tema, key=lambda n: (bool(CITA.search(n["t"])), abs(pos.get(n["m"], 5) - 2), len(n["t"])))
    otros = list(dict.fromkeys(n["m"] for n in tema if n["m"] != principal["m"]))

    dicen, usados = [], {principal["m"]}
    orden = [n for n in tema if n is not principal] + [n for n in noticias if n not in tema and reciente(n)]
    for lado in (lambda p: p < 2, lambda p: p > 2, lambda p: p == 2):
        k = 0
        for n in orden:
            if k < 2 and n["m"] in pos and lado(pos[n["m"]]) and n["m"] not in usados:
                usados.add(n["m"])
                dicen.append({"m": n["m"], "u": n["u"], "x": n["t"]})
                k += 1
    return {"t": principal["t"], "m": principal["m"], "u": principal["u"], "otros": otros[:8], "dicen": dicen}


def main():
    datos = json.loads(DATOS.read_text(encoding="utf-8"))
    ahora = datetime.now(MADRID)
    corta = lambda d: f"{d.day} {MESES[d.month - 1]}"
    print("Leyendo periódicos…")
    vistos = {x for n in datos["news"] + datos["archive"] for x in (n["u"], n["t"].lower())}
    cands, por_medio = [], Counter()
    for n in sorted(leer_todos(), key=lambda n: n["ts"], reverse=True):
        if not ahora - timedelta(hours=48) <= n["ts"] <= ahora + timedelta(minutes=10) or n["u"] in vistos or n["t"].lower() in vistos:
            continue
        relevante = TEMA.search(n["t"]) or (CERCA.search(n["t"]) and NUCLEO.search(n["desc"]))
        if not relevante or DIRECTO.search(n["t"]) or por_medio[n["m"]] >= MAX_POR_MEDIO:
            continue
        por_medio[n["m"]] += 1
        vistos |= {n["u"], n["t"].lower()}
        cands.append(n)
    nuevas = [{"f": "despues", "t": n["t"], "m": n["m"], "d": corta(n["ts"].astimezone(MADRID)), "u": n["u"], "e": "",
               "ts": n["ts"].astimezone(timezone.utc).isoformat(timespec="minutes")} for n in equilibrar(cands)]
    nuevas.sort(key=momento, reverse=True)
    print(f"{len(cands)} titulares nuevos sobre el tema; {len(nuevas)} añadidos")
    todas = nuevas + datos["news"]
    datos["news"], datos["archive"] = todas[:40], todas[40:] + datos["archive"]
    grupos = etiquetar(datos["news"])
    datos["portada"] = elegir_portada(datos["news"], grupos)
    if nuevas:
        datos["updated"] = f"{corta(ahora)} {ahora:%Y, %H:%M}"
    datos["checkedAt"] = datetime.now(timezone.utc).isoformat(timespec="seconds")
    temporal = DATOS.with_suffix(".tmp")
    temporal.write_text(json.dumps(datos, ensure_ascii=False, indent=1), encoding="utf-8")
    temporal.replace(DATOS)


if __name__ == "__main__":
    main()
