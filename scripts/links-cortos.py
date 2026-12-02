"""Genera los links cortos de difusión (por ejemplo enosfera.com.ar/wa/productores).

Cada link es una página mínima que redirige a la landing con el perfil y los UTM, así el link
que se comparte queda limpio pero la planilla y Analytics siguen sabiendo de dónde llegó la visita.
Las páginas llevan la misma vista previa que la landing para que WhatsApp y las redes la muestren.

Uso: python3 scripts/links-cortos.py  (desde la raíz del repo). Vuelve a generar todas las carpetas.
"""
import os
import shutil

BASE = 'https://enosfera.com.ar/'
CAMPANA = 'lanzamiento'

# carpeta: (utm_source, utm_medium, nombre para la tabla)
CANALES = {
    'wa': ('whatsapp', 'mensaje', 'WhatsApp'),
    'ig': ('instagram', 'bio', 'Instagram'),
    'fb': ('facebook', 'post', 'Facebook'),
    'in': ('linkedin', 'post', 'LinkedIn'),
    'mail': ('email', 'mensaje', 'Email'),
    'qr': ('qr', 'impreso', 'QR impreso'),
}
# subcarpeta: valor de ?perfil= ('' = versión general)
PERFILES = {'': '', 'productores': 'productor', 'sommeliers': 'sommelier', 'creadores': 'creador', 'miembros': 'miembro'}

PLANTILLA = '''<!doctype html>
<html lang="es-AR">
<head>
<meta charset="utf-8">
<title>Enosfera · El mundo del vino en tus manos</title>
<meta name="robots" content="noindex">
<link rel="canonical" href="https://enosfera.com.ar/">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Enosfera">
<meta property="og:locale" content="es_AR">
<meta property="og:url" content="https://enosfera.com.ar/">
<meta property="og:title" content="Enosfera · El mundo del vino en tus manos">
<meta property="og:description" content="Enosfera es la plataforma donde productores, sommeliers y creadores tienen su espacio propio para ofrecer catas, cursos y productos en preventa.">
<meta property="og:image" content="https://enosfera.com.ar/assets/img/og-enosfera-2.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta http-equiv="refresh" content="0; url={destino}">
<script>location.replace({destino_js});</script>
</head>
<body><p><a href="{destino}">Ir a Enosfera</a></p></body>
</html>
'''


def destino(fuente, medio, perfil):
    q = (f'perfil={perfil}&' if perfil else '') + f'utm_source={fuente}&utm_medium={medio}&utm_campaign={CAMPANA}'
    return BASE + '?' + q


def main():
    for carpeta, (fuente, medio, _) in CANALES.items():
        shutil.rmtree(carpeta, ignore_errors=True)
        for sub, perfil in PERFILES.items():
            ruta = os.path.join(carpeta, sub) if sub else carpeta
            os.makedirs(ruta, exist_ok=True)
            url = destino(fuente, medio, perfil)
            with open(os.path.join(ruta, 'index.html'), 'w') as f:
                f.write(PLANTILLA.format(destino=url.replace('&', '&amp;'), destino_js=repr(url)))
            print(f'{BASE}{carpeta}' + (f'/{sub}' if sub else '') + f'  ->  {url}')


if __name__ == '__main__':
    main()
