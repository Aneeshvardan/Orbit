from pathlib import Path
from struct import pack
import sys

def block(kind, payload):
    return pack('>4sI',kind.encode(),8+len(payload))+payload

icons=[]
for size,normal,retina in [(16,'icp4','ic11'),(32,'icp5','ic12'),(128,'ic07','ic13'),(256,'ic08','ic14'),(512,'ic09','ic10')]:
    for key,suffix in [(normal,''),(retina,'@2x')]:
        png=Path(f'build/Orbit.iconset/icon_{size}x{size}{suffix}.png').read_bytes()
        assert png.startswith(b'\x89PNG')
        icons.append(block(key,png))
Path(sys.argv[1]).write_bytes(block('icns',b''.join(icons)))
