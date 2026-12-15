"""Arte de LUMA · SELVA (icono, Android, splash, gráfico destacado, portadas) a partir de renders del juego.
Uso: python tools/make_assets.py   (desde games/selva; antes hay que generar resources/art/ con las capturas)
"""
import os, subprocess, sys
here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
subprocess.run([sys.executable, os.path.join(here, '..', '..', 'luma-run', 'tools', 'make_run_assets.py'), here, 'SELVA', '#b6ff7a'], check=True)
