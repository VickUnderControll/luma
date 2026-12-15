"""Arte de LUMA · CUMBRE (icono, Android, splash, gráfico destacado, portadas) a partir de renders del juego.
Uso: python tools/make_assets.py   (desde games/cumbre; antes hay que generar resources/art/ con las capturas)
"""
import os, subprocess, sys
here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
subprocess.run([sys.executable, os.path.join(here, '..', '..', 'luma-run', 'tools', 'make_run_assets.py'), here, 'CUMBRE', '#ffc27a'], check=True)
