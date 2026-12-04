"""Approximate general wreck symbols from the 2025 West Coast Trail map.

Pixel coordinates use a 4600 px wide render. Subtract (565,850) from page
one and (0,925) from page two. Control points are Natural Resources Canada
Geographical Names Database features. The similarity fit operates in local
east/north coordinates. Round to hundredths of a degree for regional use.
"""
import csv
from pathlib import Path
from math import cos, radians

GUIDE = 'https://parks.canada.ca/-/media/pn-np/bc/pacificrim/wet4/visit/pdf/wct_en-2025-web.pdf'
CONTROLS = {
    1: [(148,205,-125.217222,48.7875),    # Cape Beale
        (809,385,-125.154722,48.749167),  # Seabird Rocks
        (1469,494,-125.100833,48.721944), # Pachena Point
        (2850,193,-124.926667,48.690833)],# Tsusiat Falls
    2: [(1251,402,-124.751389,48.610833), # Carmanah Point
        (1576,482,-124.716111,48.594167), # Bonilla Point
        (3091,290,-124.552222,48.556111), # Camper Bay
        (3586,220,-124.498056,48.542778)] # Owen Point
}

def estimate(page, x, y):
    scale = cos(radians(48.65))
    pairs = [(complex(px,-py),complex(lon*scale,lat)) for px,py,lon,lat in CONTROLS[page]]
    a,b = [sum(values)/len(pairs) for values in zip(*pairs)]
    rotation = sum((p-a).conjugate()*(q-b) for p,q in pairs)/sum(abs(p-a)**2 for p,q in pairs)
    if any(abs((p-a)*rotation+b-q) > .01 for p,q in pairs):
        raise ValueError('West Coast Trail control points disagree')
    z = (complex(x,-y)-a)*rotation+b
    return round(z.real/scale,2),round(z.imag,2)

def sites():
    with Path(__file__).with_name('pacific-markers.csv').open(encoding='utf8') as stream:
        for row in csv.DictReader(stream):
            page=int(row['page'])
            lon,lat=estimate(page,int(row['x']),int(row['y']))
            yield dict(region='BC',name=row['name'],date=row['date'],event='Wreck',
                       place=row['place']+', West Coast Trail, Vancouver Island',
                       note=row['note'],source=GUIDE+'#page='+str(page),lon=lon,lat=lat)
